import { Injectable } from '@nestjs/common';
import { AdSettlement } from '@prisma/client';
import { AppError, NotFound } from '../../common/errors';
import { PrismaService, Tx } from '../../common/prisma.service';
import { AuditService } from '../admin/audit.service';
import { toCsv } from '../settlement/settlement.rules';
import { formatBizNo, isPeriod, monthRange, sumEntries, validBizNo } from './ad-settlement.rules';

export const STATUS_LABEL: Record<string, string> = { DRAFT: '초안', CONFIRMED: '확정', INVOICE_REQUESTED: '세금계산서 요청', INVOICED: '세금계산서 발행 기록', PAID: '입금 확인', VOID: '무효' };
/** 전자세금계산서 발행(홈택스·ASP) 연동 전: 요청 기록만 남기고 실제 발행은 운영자가 외부에서 한 뒤 승인번호를 기록 */
export const INVOICE_INTEGRATION = { status: 'PENDING_INTEGRATION', note: '전자세금계산서 발행 시스템 미연동(외부 연동 대기) — 실제 발행은 외부에서 하고 승인번호만 기록해요.' };

/**
 * 광고주 월 정산. 원장(AdRevenueEntry)을 KST 월로 묶어 광고주별 스냅샷을 만든다.
 * 원장 행은 생성 시각이 속한 한 달에만 들어가므로 이중 정산이 없고, 다음 달 취소(REVERSAL)는 다음 달 정산에서 차감된다.
 * 확정 이후 금액 변경 불가 — 잘못된 정산은 무효(VOID) 후 재생성(revision+1). 모든 변경은 감사 로그.
 */
@Injectable()
export class AdSettlementService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  private view(s: AdSettlement) {
    return { ...s, statusLabel: STATUS_LABEL[s.status] ?? s.status, entryCount: s.entryIds.length, entryIds: undefined, invoiceIntegration: INVOICE_INTEGRATION };
  }

  private async compute(db: Tx | PrismaService, period: string) {
    const { start, end } = monthRange(period);
    const rows = await db.adRevenueEntry.findMany({ where: { createdAt: { gte: start, lt: end } }, orderBy: { createdAt: 'asc' } });
    const camps = await db.adCampaign.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.campaignId))] } }, select: { id: true, advertiserName: true, isDemo: true } });
    const byCamp = new Map(camps.map((c) => [c.id, c]));
    const groups = new Map<string, { entries: typeof rows; demo: boolean }>();
    for (const r of rows) {
      const c = byCamp.get(r.campaignId);
      const name = c?.advertiserName ?? '(삭제된 캠페인)';
      const g = groups.get(name) ?? groups.set(name, { entries: [], demo: true }).get(name)!;
      g.entries.push(r); g.demo = g.demo && !!c?.isDemo;
    }
    return groups;
  }

  async list(period?: string) {
    const rows = await this.prisma.adSettlement.findMany({ where: period ? { period } : {}, orderBy: [{ period: 'desc' }, { advertiserName: 'asc' }, { revision: 'desc' }], take: 300 });
    return rows.map((r) => this.view(r));
  }

  /** 초안 생성·갱신 (재실행 안전). 확정 이후 건은 건드리지 않음 */
  async generate(adminId: string, period: string, ip?: string) {
    if (!isPeriod(period)) throw new AppError('INVALID_PERIOD', '정산 월을 YYYY-MM 형식으로 입력해 주세요.');
    if (monthRange(period).start > new Date()) throw new AppError('FUTURE_PERIOD', '아직 시작하지 않은 달은 정산할 수 없어요.');
    return this.prisma.$transaction(async (tx) => {
      const groups = await this.compute(tx, period);
      const out: AdSettlement[] = [];
      for (const [name, g] of groups) {
        const sums = sumEntries(g.entries);
        const data = { ...sums, entryIds: g.entries.map((e) => e.id), isDemo: g.demo };
        const latest = await tx.adSettlement.findFirst({ where: { period, advertiserName: name }, orderBy: { revision: 'desc' } });
        if (latest && latest.status === 'DRAFT') out.push(await tx.adSettlement.update({ where: { id: latest.id }, data }));
        else if (!latest || latest.status === 'VOID') out.push(await tx.adSettlement.create({ data: { period, advertiserName: name, revision: (latest?.revision ?? 0) + 1, createdById: adminId, ...data } }));
        else out.push(latest);
      }
      await this.audit.log(tx, { actorId: adminId, action: 'AD_SETTLEMENT_GENERATE', targetType: 'AdSettlement', targetId: period, after: out.map((s) => ({ id: s.id, advertiser: s.advertiserName, status: s.status, supply: s.supplyAmount })), ip });
      return out.map((s) => this.view(s));
    });
  }

  private async transition(adminId: string, id: string, from: string[], action: string, ip: string | undefined, patch: (s: AdSettlement, tx: Tx) => Promise<Partial<AdSettlement>>) {
    return this.prisma.$transaction(async (tx) => {
      const s = await tx.adSettlement.findUnique({ where: { id } });
      if (!s) throw NotFound('정산');
      if (!from.includes(s.status)) throw new AppError('INVALID_SETTLEMENT_STATUS', `${STATUS_LABEL[s.status]} 상태에서는 할 수 없어요.`, 409);
      const data = await patch(s, tx);
      const r = await tx.adSettlement.update({ where: { id }, data });
      await this.audit.log(tx, { actorId: adminId, action, targetType: 'AdSettlement', targetId: id, before: { status: s.status, supply: s.supplyAmount }, after: { status: r.status, supply: r.supplyAmount, ...data, entryIds: undefined }, ip });
      return this.view(r);
    });
  }

  /** 확정: 월이 끝난 뒤에만. 확정 직전 원장으로 다시 계산해 스냅샷을 고정 */
  confirm(adminId: string, id: string, ip?: string) {
    return this.transition(adminId, id, ['DRAFT'], 'AD_SETTLEMENT_CONFIRM', ip, async (s, tx) => {
      if (monthRange(s.period).end > new Date()) throw new AppError('PERIOD_NOT_CLOSED', '월이 끝난 뒤(KST)에 확정할 수 있어요.');
      const g = (await this.compute(tx, s.period)).get(s.advertiserName);
      const sums = sumEntries(g?.entries ?? []);
      return { ...sums, entryIds: (g?.entries ?? []).map((e) => e.id), status: 'CONFIRMED', confirmedById: adminId, confirmedAt: new Date() };
    });
  }

  requestInvoice(adminId: string, id: string, bizNo: string, bizName: string, ip?: string) {
    return this.transition(adminId, id, ['CONFIRMED'], 'AD_INVOICE_REQUEST', ip, async (s) => {
      if (s.isDemo) throw new AppError('DEMO_ADVERTISER', '데모 광고주는 세금계산서를 요청할 수 없어요.');
      if (s.totalAmount <= 0) throw new AppError('NO_AMOUNT', '청구할 금액이 없어요.');
      if (!validBizNo(bizNo)) throw new AppError('INVALID_BIZNO', '사업자등록번호를 다시 확인해 주세요.');
      const name = bizName.trim();
      if (name.length < 2) throw new AppError('INVALID_INPUT', '상호를 입력해 주세요.');
      return { status: 'INVOICE_REQUESTED', bizNo: formatBizNo(bizNo), bizName: name.slice(0, 60) };
    });
  }

  recordInvoice(adminId: string, id: string, invoiceNo: string, issuedAt: string, ip?: string) {
    return this.transition(adminId, id, ['INVOICE_REQUESTED'], 'AD_INVOICE_RECORD', ip, async () => {
      const no = invoiceNo.trim();
      if (!/^[0-9A-Za-z-]{8,40}$/.test(no)) throw new AppError('INVALID_INVOICE_NO', '승인번호를 다시 확인해 주세요.');
      const at = new Date(issuedAt);
      if (Number.isNaN(at.getTime()) || at > new Date()) throw new AppError('INVALID_DATE', '발행일을 다시 확인해 주세요.');
      return { status: 'INVOICED', invoiceNo: no, invoiceIssuedAt: at };
    });
  }

  markPaid(adminId: string, id: string, paidAt: string, ip?: string) {
    return this.transition(adminId, id, ['INVOICED'], 'AD_SETTLEMENT_PAID', ip, async (s) => {
      const at = new Date(paidAt);
      if (Number.isNaN(at.getTime()) || at > new Date() || (s.invoiceIssuedAt && at < new Date(s.invoiceIssuedAt.getTime() - 86400000 * 31))) throw new AppError('INVALID_DATE', '입금일을 다시 확인해 주세요.');
      return { status: 'PAID', paidAt: at };
    });
  }

  void(adminId: string, id: string, reason: string, ip?: string) {
    return this.transition(adminId, id, ['DRAFT', 'CONFIRMED', 'INVOICE_REQUESTED', 'INVOICED'], 'AD_SETTLEMENT_VOID', ip, async () => {
      const r = reason.trim();
      if (r.length < 2) throw new AppError('INVALID_INPUT', '무효 사유를 입력해 주세요.');
      return { status: 'VOID', voidReason: r.slice(0, 200) };
    });
  }

  async csv(period: string) {
    const rows = (await this.list(period)).filter((r) => r.status !== 'VOID');
    return toCsv(['정산월', '광고주', '차수', '인정건수', '인정금액', '취소건수', '취소금액', '공급가액', '부가세', '합계', '상태', '사업자번호', '승인번호'],
      rows.map((r) => [r.period, r.advertiserName, r.revision, r.creditCount, r.creditAmount, r.reversalCount, r.reversalAmount, r.supplyAmount, r.vatAmount, r.totalAmount, r.statusLabel, r.bizNo ?? '', r.invoiceNo ?? '']));
  }
}
