import { Injectable } from '@nestjs/common';
import { AppError, NotFound } from '../../common/errors';
import { PrismaService } from '../../common/prisma.service';
import { checkText } from '../../common/text-filter';
import { AuditService } from '../admin/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { DEMO_PARTNERS, SIDO } from './startup.rules';

export const INQUIRY_TIMING = ['3개월 이내', '6개월 이내', '1년 이내', '아직 미정'];
export const INQUIRY_CONTACT = ['앱 알림', '전화', '이메일'];
export const INQUIRY_CONSENT_VERSION = 'su-partner-consent-2026-12-17';
export const INQUIRY_STATUS: Record<string, string> = { RECEIVED: '접수 완료', REVIEW: '업체 확인 대기', CONTACTED: '상담 연락', DONE: '상담 완료', CANCELED: '취소' };
const OPEN = ['RECEIVED', 'REVIEW', 'CONTACTED'];
const DAILY_LIMIT = 5;
export const NOTICE_TYPES: Record<string, string> = { GUARANTEE: '보증', LOAN: '융자', GRANT: '지원금' };
/** 외부 전송: 제휴 계약·개인정보 제공 절차가 확정되기 전에는 하지 않는다 (승인 필요 항목) */
export const DELIVERY_NOTE = '업체 전송 보류 — 제휴 확정 전에는 PLIT 안에 접수 기록만 남고 업체로 개인정보가 전달되지 않아요.';

export interface InquiryInput { service: string; region: string; timing: string; contact: string; memo?: string; consent: boolean }
export interface NoticeInput { sido: string; title: string; type: string; url?: string; note?: string; rate?: string; limit?: string; basis?: string }

@Injectable()
export class StartupPartnersService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly notifications: NotificationsService) {}

  private view(q: { id: string; partnerId: string; partnerName: string; category: string; service: string; region: string; timing: string; contact: string; memo: string | null; status: string; isDemoPartner: boolean; deliveredAt: Date | null; createdAt: Date; updatedAt: Date }) {
    return { ...q, statusLabel: INQUIRY_STATUS[q.status] ?? q.status, delivery: q.deliveredAt ? 'DELIVERED' : 'HELD', deliveryNote: DELIVERY_NOTE };
  }

  async submit(userId: string, partnerId: string, f: InquiryInput) {
    const p = DEMO_PARTNERS.find((x) => x.id === partnerId);
    if (!p) throw NotFound('파트너');
    if (f.consent !== true) throw new AppError('CONSENT_REQUIRED', '개인정보 제공 동의가 필요해요.');
    if (!INQUIRY_TIMING.includes(f.timing) || !INQUIRY_CONTACT.includes(f.contact)) throw new AppError('INVALID_INPUT', '필수 항목을 모두 선택해 주세요.');
    // 금칙어 목록의 '대출'은 창업 자금 상담에선 정상 단어라 검사에서 제외 (연락처·URL·욕설은 차단)
    const fields = [f.service, f.region, f.memo ?? ''].map((v, i) => checkText(String(v ?? '').replace(/대출/g, '융자'), { allowEmpty: i === 2 }));
    const bad = fields.find((r) => !r.ok);
    if (bad && !bad.ok) throw new AppError(bad.code === 'EMPTY' ? 'INVALID_INPUT' : `TEXT_${bad.code}`, bad.code === 'EMPTY' ? '필수 항목을 모두 입력해 주세요.' : bad.message);
    const [service, region, memo] = [f.service, f.region, f.memo ?? ''].map((v) => String(v ?? '').trim());
    return this.prisma.$transaction(async (tx) => {
      if (await tx.startupInquiry.count({ where: { userId, partnerId, status: { in: OPEN } } })) throw new AppError('DUPLICATE_INQUIRY', '이미 진행 중인 상담 신청이 있어요. 내 상담 내역에서 확인해 주세요.', 409);
      if (await tx.startupInquiry.count({ where: { userId, createdAt: { gte: new Date(Date.now() - 86400000) } } }) >= DAILY_LIMIT) throw new AppError('INQUIRY_LIMIT', '상담 신청은 하루 5건까지 할 수 있어요.', 429);
      const now = new Date();
      const q = await tx.startupInquiry.create({ data: {
        userId, partnerId, partnerName: p.name, category: p.category, service: service.slice(0, 40), region: region.slice(0, 40), timing: f.timing, contact: f.contact, memo: memo ? memo.slice(0, 300) : null,
        consentVersion: INQUIRY_CONSENT_VERSION, consentAt: now, isDemoPartner: p.isDemo,
      } });
      await tx.startupInquiryEvent.create({ data: { inquiryId: q.id, status: 'RECEIVED', by: 'USER', actorId: userId } });
      return this.view(q);
    });
  }

  async mine(userId: string) {
    const rows = await this.prisma.startupInquiry.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 50 });
    return rows.map((q) => this.view(q));
  }

  async cancel(userId: string, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const q = await tx.startupInquiry.findUnique({ where: { id } });
      if (!q || q.userId !== userId) throw NotFound('상담 신청');
      if (!OPEN.includes(q.status)) throw new AppError('INQUIRY_CLOSED', '이미 종료된 상담 신청이에요.');
      const r = await tx.startupInquiry.update({ where: { id }, data: { status: 'CANCELED' } });
      await tx.startupInquiryEvent.create({ data: { inquiryId: id, status: 'CANCELED', by: 'USER', actorId: userId } });
      return this.view(r);
    });
  }

  // ── 관리자 ──
  async adminList(status?: string) {
    const rows = await this.prisma.startupInquiry.findMany({ where: status ? { status } : {}, orderBy: { createdAt: 'desc' }, take: 200, include: { events: { orderBy: { createdAt: 'asc' } } } });
    const users = await this.prisma.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.userId))] } }, select: { id: true, nickname: true } });
    const nick = new Map(users.map((u) => [u.id, u.nickname]));
    return rows.map(({ events, ...q }) => ({ ...this.view(q), nickname: nick.get(q.userId) ?? '-', events }));
  }

  async adminSetStatus(adminId: string, id: string, status: string, note: string | undefined, ip?: string) {
    if (!(status in INQUIRY_STATUS) || status === 'RECEIVED') throw new AppError('INVALID_STATUS', '상태를 다시 선택해 주세요.');
    return this.prisma.$transaction(async (tx) => {
      const q = await tx.startupInquiry.findUnique({ where: { id } });
      if (!q) throw NotFound('상담 신청');
      if (!OPEN.includes(q.status)) throw new AppError('INQUIRY_CLOSED', '이미 종료된 상담 신청이에요.');
      const r = await tx.startupInquiry.update({ where: { id }, data: { status } });
      await tx.startupInquiryEvent.create({ data: { inquiryId: id, status, by: 'ADMIN', actorId: adminId, note: note?.trim().slice(0, 200) || null } });
      await this.audit.log(tx, { actorId: adminId, action: 'STARTUP_INQUIRY_STATUS', targetType: 'StartupInquiry', targetId: id, before: { status: q.status }, after: { status }, ip });
      await this.notifications.notify(tx, { userId: q.userId, type: 'STARTUP_INQUIRY', title: `상담 신청 상태: ${INQUIRY_STATUS[status]}`, body: `${q.partnerName} · ${q.service}`, link: '/startup/partners#su-my-inq', dedupeKey: `su-inq:${id}:${status}` });
      return this.view(r);
    });
  }

  // ── 재단 공지 ──
  async notices(sido?: string) {
    return this.prisma.fundNotice.findMany({ where: { status: 'ACTIVE', ...(sido ? { sido } : {}) }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, sido: true, title: true, type: true, url: true, note: true, rate: true, limit: true, basis: true, createdAt: true } })
      .then((rows) => rows.map((n) => ({ ...n, typeLabel: NOTICE_TYPES[n.type] ?? n.type, rate: n.basis ? n.rate : null, limit: n.basis ? n.limit : null })));
  }
  adminNotices() { return this.prisma.fundNotice.findMany({ orderBy: { createdAt: 'desc' }, take: 200 }); }

  async adminCreateNotice(adminId: string, n: NoticeInput, ip?: string) {
    if (!SIDO.includes(n.sido)) throw new AppError('INVALID_REGION', '시·도를 다시 선택해 주세요.');
    if (!(n.type in NOTICE_TYPES)) throw new AppError('INVALID_TYPE', '안내 유형을 다시 선택해 주세요.');
    const url = n.url?.trim() || null;
    if (url && !/^https:\/\/[^\s]+$/.test(url)) throw new AppError('OFFICIAL_URL_REQUIRED', '링크는 https:// 로 시작하는 공식 주소만 등록할 수 있어요.');
    const rate = n.rate?.trim() || null, limit = n.limit?.trim() || null, basis = n.basis?.trim() || null;
    if ((rate || limit) && !basis) throw new AppError('BASIS_REQUIRED', '금리·한도를 입력하려면 출처·기준일을 함께 입력해 주세요.');
    return this.prisma.$transaction(async (tx) => {
      const r = await tx.fundNotice.create({ data: { sido: n.sido, title: n.title.trim(), type: n.type, url, note: n.note?.trim() || null, rate, limit, basis, createdBy: adminId } });
      await this.audit.log(tx, { actorId: adminId, action: 'FUND_NOTICE_CREATE', targetType: 'FundNotice', targetId: r.id, after: { sido: r.sido, title: r.title, rate, limit, basis }, ip });
      return r;
    });
  }

  async adminSetNoticeStatus(adminId: string, id: string, status: 'ACTIVE' | 'HIDDEN', ip?: string) {
    return this.prisma.$transaction(async (tx) => {
      const b = await tx.fundNotice.findUnique({ where: { id } });
      if (!b) throw NotFound('재단 공지');
      const r = await tx.fundNotice.update({ where: { id }, data: { status } });
      await this.audit.log(tx, { actorId: adminId, action: 'FUND_NOTICE_STATUS', targetType: 'FundNotice', targetId: id, before: { status: b.status }, after: { status }, ip });
      return r;
    });
  }
}
