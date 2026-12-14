import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from './helpers';

const DAY = 86400000;
const ANS = [3, 2, 2, 1, 3]; // 11/15 → 73점

describe('AI 부스터 분석 · MY 요약 (서버 계산 · 이용권 서버 검증)', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());
  beforeAll(async () => { await resetDb(); app = await createApp(); });
  afterAll(async () => { await app.close(); await prisma.$disconnect(); });

  async function participant(minutes: number) {
    const u = await signup(app);
    const j = await http().post('/api/v1/challenges/is-open/join').set(u.auth).send({ plan: 'FREE' }).expect(201);
    const enrollmentId = j.body.enrollment.id as string;
    await prisma.enrollment.update({ where: { id: enrollmentId }, data: { joinedAt: new Date(Date.now() - 10 * DAY) } });
    await prisma.studySession.createMany({ data: Array.from({ length: 7 }, (_, i) => ({ userId: u.id, enrollmentId, status: 'COMPLETED' as const, startedAt: new Date(Date.now() - i * DAY - 3600_000), endedAt: new Date(Date.now() - i * DAY), minutes, elapsedSec: minutes * 60 })) });
    await prisma.studyRecord.update({ where: { enrollmentId }, data: { totalMin: minutes * 7, progress: 40 } });
    return { ...u, enrollmentId };
  }
  async function buyPass(auth: Record<string, string>, offeringId = 'is-open') {
    const o = await http().post('/api/v1/payments/orders').set(auth).send({ offeringId }).expect(201);
    await http().post('/api/v1/payments/confirm').set(auth).send({ orderNo: o.body.orderNo, paymentKey: `mock_ok_${o.body.orderNo}`, amount: o.body.amount }).expect(200);
  }

  it('로그인 필요 · 입력 검증', async () => {
    await http().get('/api/v1/ai/options').expect(401);
    await http().get('/api/v1/me/summary').expect(401);
    const u = await signup(app);
    await http().post('/api/v1/ai/sessions/is-open/analyze').set(u.auth).send({ hours: 90, progress: 10, answers: ANS }).expect(400);
    await http().post('/api/v1/ai/sessions/is-open/analyze').set(u.auth).send({ hours: 8, progress: 10, answers: [3, 3] }).expect(400);
    await http().post('/api/v1/ai/sessions/is-open/analyze').set(u.auth).send({ hours: 8, progress: 10, answers: ANS, estimate: 99 }).expect(400); // 클라이언트 결과값 거부
    await http().get('/api/v1/ai/sessions/nope').set(u.auth).expect(404);
  });

  it('참여 전 무료 기본 분석: 입력값으로 지표 계산 · 표본 부족이면 비교 숨김 · XP 하루 1회 · 부스터 영역 잠금', async () => {
    const u = await signup(app);
    await http().post('/api/v1/me/mate').set(u.auth).send({ species: 'DOG' }).expect(201);
    const opt = await http().get('/api/v1/ai/options').set(u.auth).expect(200);
    expect(opt.body).toMatchObject({ price: 29000, analysisXp: 15, missionXp: 25 });
    expect(opt.body.items.map((x: { id: string }) => x.id)).toContain('is-open');
    const v = await http().get('/api/v1/ai/sessions/is-open').set(u.auth).expect(200);
    expect(v.body).toMatchObject({ pass: null, enrollment: null, booster: null, agg: { enough: false, avgDaily: null }, todayAnalysis: false });
    const a = await http().post('/api/v1/ai/sessions/is-open/analyze').set(u.auth).send({ hours: 7, progress: 30, answers: ANS }).expect(200);
    expect(a.body).toMatchObject({ xp: 15, noPet: false, result: { test: 73, daily: 60, progress: 30, compare: null, detail: null, basis: expect.stringContaining('집계 미포함') } });
    expect(a.body.result.estimate).toBeGreaterThanOrEqual(5);
    expect(a.body.result.estimate).toBeLessThanOrEqual(95);
    expect(a.body.result.index.version).toBe('plit-challenge-index-1.0');
    const again = await http().post('/api/v1/ai/sessions/is-open/analyze').set(u.auth).send({ hours: 7, progress: 30, answers: ANS }).expect(200);
    expect(again.body.xp).toBe(0); // 하루 1회
    expect((await http().get('/api/v1/ai/sessions/is-open').set(u.auth).expect(200)).body.todayAnalysis).toBe(true);
    // 부스터 미션은 이용권 필요 (서버 검증)
    await http().post('/api/v1/ai/sessions/is-open/missions/m-weak').set(u.auth).expect(403);
    // 참여 전 입력값은 회차 집계에 들어가지 않음
    expect(await prisma.studySession.count({ where: { userId: u.id } })).toBe(0);
  });

  it('부스터 패스 보유 + 표본 충분: 상세 비교·분포·순위·추세 · 미션 XP 하루 1회 · 다른 회차는 잠김', async () => {
    for (let i = 0; i < 10; i++) await participant(60);
    const me = await participant(90);
    await buyPass(me.auth);
    await http().post('/api/v1/ai/sessions/is-open/analyze').set(me.auth).send({ hours: 0, progress: 40, answers: ANS }).expect(200);
    const a = await http().post('/api/v1/ai/sessions/is-open/analyze').set(me.auth).send({ hours: 0, progress: 40, answers: ANS }).expect(200);
    // 참여 중이면 입력 시간 대신 내부 학습 기록(최근 7일 평균 90분) 사용
    expect(a.body.result).toMatchObject({ daily: 90, basis: expect.stringContaining('챌린지 학습 기록') });
    expect(a.body.result.compare).toMatchObject({ wdl: 'WIN', sample: 11 });
    expect(a.body.result.detail.rows[0]).toMatchObject({ label: '일평균 학습시간 (7일)', me: 90, wdl: 'WIN' });
    const v = await http().get('/api/v1/ai/sessions/is-open').set(me.auth).expect(200);
    expect(v.body.pass).not.toBeNull();
    expect(v.body.agg).toMatchObject({ enough: true, sample: 11, avgProgress: 40 });
    expect(v.body.booster.ranks).toMatchObject({ rank: 1, of: 11 });
    expect(v.body.booster.distribution.reduce((s: number, b: { count: number }) => s + b.count, 0)).toBe(11);
    expect(v.body.booster.trend).toHaveLength(2);
    expect(v.body.booster.phases.items).toHaveLength(4);
    expect(JSON.stringify(v.body)).not.toContain('"userId"'); // 타인 원천 기록 비노출
    const m = await http().post('/api/v1/ai/sessions/is-open/missions/m-weak').set(me.auth).expect(200);
    expect(m.body).toMatchObject({ xp: 25, noPet: true });
    await http().post('/api/v1/ai/sessions/is-open/missions/m-weak').set(me.auth).expect(409);
    await http().post('/api/v1/ai/sessions/is-open/missions/hack').set(me.auth).expect(404);
    expect((await http().get('/api/v1/ai/sessions/is-open').set(me.auth).expect(200)).body.missions.find((x: { id: string }) => x.id === 'm-weak').done).toBe(true);
    // 패스 없는 다른 회차는 부스터 영역 없음
    const other = await http().get('/api/v1/ai/sessions/is-small').set(me.auth).expect(200);
    expect(other.body.booster).toBeNull();
    // 플릿런 참가자는 비교(WIN/DRAW/LOSE)는 보지만 상세는 잠김
    const free = await participant(60);
    const fa = await http().post('/api/v1/ai/sessions/is-open/analyze').set(free.auth).send({ hours: 0, progress: 40, answers: ANS }).expect(200);
    expect(fa.body.result.compare).not.toBeNull();
    expect(fa.body.result.detail).toBeNull();
    // 환불되면 이용권이 회수되어 다시 잠김
    const order = await prisma.order.findFirstOrThrow({ where: { userId: me.id, status: 'PAID' } });
    await http().post(`/api/v1/payments/orders/${order.orderNo}/refund`).set(me.auth).expect(200);
    expect((await http().get('/api/v1/ai/sessions/is-open').set(me.auth).expect(200)).body.booster).toBeNull();
    await http().post('/api/v1/ai/sessions/is-open/missions/m-retest').set(me.auth).expect(403);
  });

  it('MY 요약: 실제 기록만 집계 · 탈퇴 시 분석 기록 파기', async () => {
    const u = await participant(30);
    await buyPass(u.auth);
    await http().put('/api/v1/certifications/industrial-safety/favorite').set(u.auth).expect((r) => expect([200, 201, 204]).toContain(r.status));
    const s = await http().get('/api/v1/me/summary').set(u.auth).expect(200);
    expect(s.headers['cache-control']).toBe('no-store');
    expect(s.body.stats).toMatchObject({ challenges: 1, clears: 0, studyMin: 210, bestStreak: 7, coupons: 0 });
    expect(s.body.stats.points).toBeGreaterThanOrEqual(0);
    expect(s.body.passes).toMatchObject({ active: 1, items: [{ offeringId: 'is-open', certName: '산업안전기사' }] });
    expect(s.body.favorites[0]).toMatchObject({ certId: 'industrial-safety', offering: { id: expect.any(String) } });
    expect(s.body.jobs).toMatchObject({ preparing: 1, verified: 0, saved: 0 });
    expect(s.body.startup.roadmap.total).toBe(6);
    await http().post('/api/v1/ai/sessions/is-open/analyze').set(u.auth).send({ hours: 3, progress: 10, answers: ANS }).expect(200);
    expect(await prisma.aiAnalysis.count({ where: { userId: u.id } })).toBe(1);
    await http().delete('/api/v1/me').set(u.auth).send({ confirm: '탈퇴합니다' }).expect(204);
    expect(await prisma.aiAnalysis.count({ where: { userId: u.id } })).toBe(0);
  });
});
