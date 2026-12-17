import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from './helpers';

/** 지난달(KST) 15일 정오, 이번 달 2일 */
const kst = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d, 3));
const now = new Date(Date.now() + 9 * 3600_000);
const [cy, cm] = [now.getUTCFullYear(), now.getUTCMonth() + 1];
const [py, pm] = cm === 1 ? [cy - 1, 12] : [cy, cm - 1];
const P = `${py}-${String(pm).padStart(2, '0')}`, CUR = `${cy}-${String(cm).padStart(2, '0')}`;

describe('광고 정산·세금계산서 기록 (e2e)', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());
  let sa: Awaited<ReturnType<typeof signup>>, op: Awaited<ReturnType<typeof signup>>;
  beforeAll(async () => {
    await resetDb(); app = await createApp();
    const base = { description: '설명', detail: ['d'], ctaText: '신청', targetFields: ['all'], topics: ['t'], status: 'ACTIVE' as const, category: 'HR' };
    await prisma.adCampaign.createMany({ data: [
      { ...base, id: 'real-1', advertiserName: '가나교육', title: 'A', cpaPrice: 15005, isDemo: false },
      { ...base, id: 'real-2', advertiserName: '가나교육', title: 'B', cpaPrice: 20000, isDemo: false },
      { ...base, id: 'demo-1', advertiserName: '데모 보험 파트너 A', title: 'C', cpaPrice: 30000, isDemo: true },
    ] });
    const e = (id: string, campaignId: string, type: string, amount: number, at: Date) => ({ id, leadId: `l-${id}`, campaignId, type, amount, dedupeKey: `${type}:${id}`, createdAt: at });
    await prisma.adRevenueEntry.createMany({ data: [
      e('e1', 'real-1', 'CREDIT', 15005, kst(py, pm, 15)), e('e2', 'real-2', 'CREDIT', 20000, kst(py, pm, 16)), e('e3', 'real-2', 'CREDIT', 20000, kst(py, pm, 17)),
      e('e4', 'real-2', 'REVERSAL', 20000, kst(py, pm, 18)), e('e5', 'demo-1', 'CREDIT', 30000, kst(py, pm, 3)),
      e('e6', 'real-2', 'REVERSAL', 20000, kst(cy, cm, 1)), // 다음 달 취소 → 이번 달 정산에서 차감
    ] });
    sa = await signup(app, { role: 'SUPER_ADMIN' }); op = await signup(app, { role: 'OPERATOR' });
  });
  afterAll(async () => { await app.close(); await prisma.$disconnect(); });

  it('월 정산 생성(광고주별·KST 월)·재실행 안전, 확정 → 세금계산서 요청(외부 연동 대기) → 승인번호 기록 → 입금, CSV, 감사 로그', async () => {
    await http().post('/api/v1/admin/ads/settlements/generate').set(op.auth).send({ period: P }).expect(403);
    expect((await http().post('/api/v1/admin/ads/settlements/generate').set(sa.auth).send({ period: '2026-13' }).expect(400)).body.code).toBe('INVALID_PERIOD');
    const g = (await http().post('/api/v1/admin/ads/settlements/generate').set(sa.auth).send({ period: P }).expect(200)).body;
    expect(g).toHaveLength(2);
    const real = g.find((s: any) => s.advertiserName === '가나교육');
    expect(real).toMatchObject({ status: 'DRAFT', creditCount: 3, creditAmount: 55005, reversalCount: 1, reversalAmount: 20000, supplyAmount: 35005, vatAmount: 3500, totalAmount: 38505, entryCount: 4, isDemo: false, invoiceIntegration: { status: 'PENDING_INTEGRATION' } });
    const demo = g.find((s: any) => s.isDemo);
    expect((await http().post('/api/v1/admin/ads/settlements/generate').set(sa.auth).send({ period: P }).expect(200)).body.find((s: any) => s.id === real.id).supplyAmount).toBe(35005);
    expect(await prisma.adSettlement.count()).toBe(2);

    // 이번 달: 아직 끝나지 않아 확정 불가 (초안만)
    const cur = (await http().post('/api/v1/admin/ads/settlements/generate').set(sa.auth).send({ period: CUR }).expect(200)).body;
    expect(cur[0]).toMatchObject({ supplyAmount: -20000, vatAmount: 0 });
    expect((await http().post(`/api/v1/admin/ads/settlements/${cur[0].id}/confirm`).set(sa.auth).expect(400)).body.code).toBe('PERIOD_NOT_CLOSED');

    // 초안 상태에서는 세금계산서 요청 불가 → 확정
    expect((await http().post(`/api/v1/admin/ads/settlements/${real.id}/invoice-request`).set(sa.auth).send({ bizNo: '123-45-67891', bizName: '가나교육' }).expect(409)).body.code).toBe('INVALID_SETTLEMENT_STATUS');
    expect((await http().post(`/api/v1/admin/ads/settlements/${real.id}/confirm`).set(sa.auth).expect(200)).body).toMatchObject({ status: 'CONFIRMED', supplyAmount: 35005 });
    await http().post(`/api/v1/admin/ads/settlements/${demo.id}/confirm`).set(sa.auth).expect(200);
    expect((await http().post(`/api/v1/admin/ads/settlements/${demo.id}/invoice-request`).set(sa.auth).send({ bizNo: '123-45-67891', bizName: '데모' }).expect(400)).body.code).toBe('DEMO_ADVERTISER');
    // 확정 후 재생성해도 확정 건은 그대로
    await http().post('/api/v1/admin/ads/settlements/generate').set(sa.auth).send({ period: P }).expect(200);
    expect((await prisma.adSettlement.findUniqueOrThrow({ where: { id: real.id } })).status).toBe('CONFIRMED');

    expect((await http().post(`/api/v1/admin/ads/settlements/${real.id}/invoice-request`).set(sa.auth).send({ bizNo: '123-45-67892', bizName: '가나교육' }).expect(400)).body.code).toBe('INVALID_BIZNO');
    const req = (await http().post(`/api/v1/admin/ads/settlements/${real.id}/invoice-request`).set(sa.auth).send({ bizNo: '1234567891', bizName: '(주)가나교육' }).expect(200)).body;
    expect(req).toMatchObject({ status: 'INVOICE_REQUESTED', bizNo: '123-45-67891', invoiceNo: null });
    expect((await http().post(`/api/v1/admin/ads/settlements/${real.id}/paid`).set(sa.auth).send({ paidAt: '2026-12-01' }).expect(409)).body.code).toBe('INVALID_SETTLEMENT_STATUS');
    expect((await http().post(`/api/v1/admin/ads/settlements/${real.id}/invoice-record`).set(sa.auth).send({ invoiceNo: 'x', issuedAt: '2026-12-01' }).expect(400)).body.code).toBe('INVALID_INVOICE_NO');
    const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
    expect((await http().post(`/api/v1/admin/ads/settlements/${real.id}/invoice-record`).set(sa.auth).send({ invoiceNo: '20261205-41000000-12345678', issuedAt: today }).expect(200)).body.status).toBe('INVOICED');
    expect((await http().post(`/api/v1/admin/ads/settlements/${real.id}/paid`).set(sa.auth).send({ paidAt: today }).expect(200)).body.status).toBe('PAID');
    expect((await http().post(`/api/v1/admin/ads/settlements/${real.id}/void`).set(sa.auth).send({ reason: '테스트' }).expect(409)).body.code).toBe('INVALID_SETTLEMENT_STATUS');

    const list = (await http().get(`/api/v1/admin/ads/settlements?period=${P}`).set(op.auth).expect(200)).body;
    expect(list.map((s: any) => s.statusLabel).sort()).toEqual(['입금 확인', '확정']);
    const csv = await http().get(`/api/v1/admin/ads/settlements/export.csv?period=${P}`).set(op.auth).expect(200);
    expect(csv.text).toContain('가나교육,1,3,55005,1,20000,35005,3500,38505,입금 확인,123-45-67891,20261205-41000000-12345678');
    const actions = (await prisma.adminAuditLog.findMany({ where: { actorId: sa.id } })).map((a) => a.action);
    expect(actions).toEqual(expect.arrayContaining(['AD_SETTLEMENT_GENERATE', 'AD_SETTLEMENT_CONFIRM', 'AD_INVOICE_REQUEST', 'AD_INVOICE_RECORD', 'AD_SETTLEMENT_PAID']));
  });

  it('무효 후 재생성은 차수(revision) +1, 무효 사유 필수', async () => {
    const d = (await prisma.adSettlement.findFirstOrThrow({ where: { isDemo: true } }));
    expect((await http().post(`/api/v1/admin/ads/settlements/${d.id}/void`).set(sa.auth).send({ reason: '    ' }).expect(400)).body.code).toBe('INVALID_INPUT');
    expect((await http().post(`/api/v1/admin/ads/settlements/${d.id}/void`).set(sa.auth).send({ reason: '단가 오입력' }).expect(200)).body).toMatchObject({ status: 'VOID', voidReason: '단가 오입력' });
    const g = (await http().post('/api/v1/admin/ads/settlements/generate').set(sa.auth).send({ period: P }).expect(200)).body;
    expect(g.find((s: any) => s.isDemo)).toMatchObject({ revision: 2, status: 'DRAFT', supplyAmount: 30000 });
  });
});
