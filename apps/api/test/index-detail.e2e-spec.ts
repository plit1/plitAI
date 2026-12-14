import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from './helpers';

describe('PLIT 도전 지표(추정) 상세 · 변화 기록 · 시뮬레이션', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());
  beforeAll(async () => { await resetDb(); app = await createApp(); });
  afterAll(async () => { await app.close(); await prisma.$disconnect(); });

  async function enrolled(plan: 'FREE' | 'PREMIUM') {
    const u = await signup(app);
    if (plan === 'PREMIUM') {
      const o = await http().post('/api/v1/payments/orders').set(u.auth).send({ offeringId: 'is-open' }).expect(201);
      await http().post('/api/v1/payments/confirm').set(u.auth).send({ orderNo: o.body.orderNo, paymentKey: `mock_ok_${o.body.orderNo}`, amount: 29000 }).expect(200);
    }
    const j = await http().post('/api/v1/challenges/is-open/join').set(u.auth).send({ plan }).expect(201);
    return { ...u, enrollmentId: j.body.enrollment.id as string };
  }
  async function study(u: { auth: Record<string, string>; enrollmentId: string }, min: number) {
    const s = await http().post(`/api/v1/enrollments/${u.enrollmentId}/sessions`).set(u.auth).expect(201);
    await prisma.studySession.update({ where: { id: s.body.id }, data: { resumedAt: new Date(Date.now() - min * 60000 - 3000) } });
    await http().post(`/api/v1/sessions/${s.body.id}/complete`).set(u.auth).expect(200);
  }

  it('플릿런: 기록 없으면 변화 0건 → 공부 완료 시 1건(같은 날은 마지막 값) · 비교·시뮬레이션은 부스터 전용', async () => {
    const u = await enrolled('FREE');
    const d0 = (await http().get(`/api/v1/enrollments/${u.enrollmentId}/index`).set(u.auth).expect(200)).body;
    expect(d0.history).toEqual([]);
    expect(d0.index.label).toBe('PLIT 도전 지표 (추정)');
    expect(d0.index.disclaimer).toContain('실제 합격 확률이 아니에요');
    expect(d0.comparison).toBeNull();
    await study(u, 30);
    await study(u, 20);
    expect(await prisma.indexSnapshot.count({ where: { enrollmentId: u.enrollmentId } })).toBe(2); // append-only
    const d1 = (await http().get(`/api/v1/enrollments/${u.enrollmentId}/index`).set(u.auth).expect(200)).body;
    expect(d1.history).toHaveLength(1);
    expect(d1.history[0].value).toBe(d1.index.value);
    expect(d1.index.components.study).toEqual(expect.any(Number));
    expect((await http().get(`/api/v1/enrollments/${u.enrollmentId}/index/simulate?progress=10`).set(u.auth).expect(403)).body.code).toBe('PREMIUM_REQUIRED');
  });

  it('부스터: 시뮬레이션은 진도·정답률만 바꿔 같은 공식으로 계산 (0~30%p 제한), 참가자 비교 포함', async () => {
    const u = await enrolled('PREMIUM');
    await study(u, 40);
    const base = (await http().get(`/api/v1/enrollments/${u.enrollmentId}/index/simulate`).set(u.auth).expect(200)).body;
    expect(base.value).toBe(base.current);
    expect(base.accuracy).toBeNull(); // 실력 점검 전에는 정답률 항목 없음
    const up = (await http().get(`/api/v1/enrollments/${u.enrollmentId}/index/simulate?progress=99&accuracy=20`).set(u.auth).expect(200)).body;
    expect(up.progress).toBe(30); // 0 + 최대 30
    expect(up.accuracy).toBe(20);
    expect(up.value).toBeGreaterThanOrEqual(5);
    const d = (await http().get(`/api/v1/enrollments/${u.enrollmentId}/index`).set(u.auth).expect(200)).body;
    expect(d.comparison).toMatchObject({ minSample: expect.any(Number), wdl: { status: 'UNAVAILABLE' } });
    const other = await signup(app);
    await http().get(`/api/v1/enrollments/${u.enrollmentId}/index`).set(other.auth).expect(404); // 남의 참여는 존재 자체를 숨김
  });
});
