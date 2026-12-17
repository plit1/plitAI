import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from './helpers';

const DAY = 86400000;
describe('시험 연기·회차 취소 → 이용권 기간 조정·전액 환불 (e2e)', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());
  let sa: Awaited<ReturnType<typeof signup>>;
  const day = (n: number) => new Date(Date.now() + n * DAY);

  beforeAll(async () => {
    await resetDb(); app = await createApp();
    sa = await signup(app, { role: 'SUPER_ADMIN' });
    await prisma.challengeOffering.create({ data: { id: 'os-1', certId: 'industrial-safety', round: '2027년 7회차', recruitEnd: day(5), examDate: day(60), durationDays: 56 } });
  });
  afterAll(async () => { await app.close(); await prisma.$disconnect(); });

  async function buyPass(offeringId = 'os-1') {
    const u = await signup(app);
    const o = await http().post('/api/v1/payments/orders').set(u.auth).send({ offeringId }).expect(201);
    await http().post('/api/v1/payments/confirm').set(u.auth).send({ orderNo: o.body.orderNo, paymentKey: `mock_ok_${o.body.orderNo}`, amount: o.body.amount }).expect(200);
    const pass = await prisma.boosterPass.findFirstOrThrow({ where: { userId: u.id, offeringId } });
    return { ...u, orderNo: o.body.orderNo as string, pass };
  }

  it('권한: 운영자·일반 회원은 연기·취소 불가', async () => {
    const op = await signup(app, { role: 'OPERATOR' });
    await http().post('/api/v1/admin/offerings/os-1/reschedule').set(op.auth).send({ examDate: day(90).toISOString(), reason: '공단 일정 변경' }).expect(403);
    await http().post('/api/v1/admin/offerings/os-1/cancel').set(op.auth).send({ reason: '테스트' }).expect(403);
  });

  it('시험 연기 → 유효 이용권 만료일 = 새 시험일 + 30일, 이력·감사·알림 / 앞당기면 이용 기간은 줄이지 않음', async () => {
    const a = await buyPass();
    const newExam = day(90);
    const r = await http().post('/api/v1/admin/offerings/os-1/reschedule').set(sa.auth).send({ examDate: newExam.toISOString(), reason: '공단 일정 변경' }).expect(201);
    expect(r.body).toMatchObject({ passesExtended: 1, notified: 1 });
    const after = await prisma.boosterPass.findUniqueOrThrow({ where: { id: a.pass.id } });
    expect(after.expiresAt.getTime()).toBe(newExam.getTime() + 30 * DAY);
    expect(await prisma.passAdjustment.findFirst({ where: { passId: a.pass.id } })).toMatchObject({ kind: 'POSTPONE', beforeExpiresAt: a.pass.expiresAt, reason: '공단 일정 변경' });
    expect(await prisma.adminAuditLog.count({ where: { action: 'OFFERING_RESCHEDULE', targetId: 'os-1' } })).toBe(1);
    expect((await prisma.notification.findFirstOrThrow({ where: { userId: a.id, type: 'OFFERING_RESCHEDULED' } })).body).toContain('연장');
    // 회원 화면에도 늘어난 기간
    const mine = (await http().get('/api/v1/payments/me/passes').set(a.auth).expect(200)).body;
    expect(JSON.stringify(mine)).toContain(after.expiresAt.toISOString());

    // 시험일을 다시 앞당겨도 이미 늘어난 이용 기간은 유지
    await http().post('/api/v1/admin/offerings/os-1/reschedule').set(sa.auth).send({ examDate: day(70).toISOString(), reason: '재조정' }).expect(201);
    expect((await prisma.boosterPass.findUniqueOrThrow({ where: { id: a.pass.id } })).expiresAt.getTime()).toBe(after.expiresAt.getTime());
    expect((await http().post('/api/v1/admin/offerings/os-1/reschedule').set(sa.auth).send({ examDate: day(1).toISOString(), reason: '오류' }).expect(400)).body.code).toBe('EXAM_BEFORE_RECRUIT_END');
  });

  it('상태만 cancelled 로 바꾸는 것은 이용권 보유자가 있으면 거절 → 회차 취소: 결제 전액 환불·관리자 지급 회수·알림, 재실행해도 중복 없음', async () => {
    const b = await buyPass();
    expect((await http().patch('/api/v1/admin/offerings/os-1').set(sa.auth).send({ status: 'cancelled' }).expect(400)).body.code).toBe('USE_CANCEL_ACTION');
    const g = await signup(app);
    const granted = await prisma.boosterPass.create({ data: { userId: g.id, certId: 'industrial-safety', offeringId: 'os-1', source: 'ADMIN_GRANT', expiresAt: day(100) } });

    const r = await http().post('/api/v1/admin/offerings/os-1/cancel').set(sa.auth).send({ reason: '시험 폐지' }).expect(201);
    expect(r.body.refunded).toHaveLength(2); // 앞 테스트 구매자 + b
    expect(r.body).toMatchObject({ status: 'cancelled', failed: [], revoked: 1 });
    expect((await prisma.order.findUniqueOrThrow({ where: { orderNo: b.orderNo } }))).toMatchObject({ status: 'REFUNDED' });
    expect(await prisma.boosterPass.count({ where: { offeringId: 'os-1', status: 'ACTIVE' } })).toBe(0);
    expect((await prisma.boosterPass.findUniqueOrThrow({ where: { id: granted.id } })).status).toBe('REVOKED');
    expect(await prisma.passAdjustment.count({ where: { offeringId: 'os-1', kind: 'CANCEL' } })).toBe(3);
    expect(await prisma.adminAuditLog.count({ where: { action: 'ORDER_REFUND' } })).toBe(2);
    expect(await prisma.notification.count({ where: { userId: b.id, type: 'OFFERING_CANCELLED' } })).toBe(1);
    expect((await prisma.challengeOffering.findUniqueOrThrow({ where: { id: 'os-1' } })).status).toBe('cancelled');

    const again = await http().post('/api/v1/admin/offerings/os-1/cancel').set(sa.auth).send({ reason: '시험 폐지' }).expect(201);
    expect(again.body).toMatchObject({ refunded: [], failed: [], revoked: 0 });
    expect(await prisma.notification.count({ where: { userId: b.id, type: 'OFFERING_CANCELLED' } })).toBe(1);
    expect((await http().post('/api/v1/admin/offerings/os-1/reschedule').set(sa.auth).send({ examDate: day(80).toISOString(), reason: 'x1' }).expect(400)).body.code).toBe('OFFERING_CLOSED');
  });
});
