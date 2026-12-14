import { INestApplication } from '@nestjs/common';
import { ChallengeType } from '@prisma/client';
import request from 'supertest';
import raw from '../src/data/certifications.raw.json';
import { createApp, prisma, resetDb, signup } from './helpers';

type Row = [string, string, string, string, ChallengeType, string, number, string, string];

describe('내 자격증 찾기 · 취향 추천 (서버 계산·익명 로그·선택 저장)', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());
  const A = { mbti: 'ENFP', social: 'people', interests: { people: 3, beauty: 3 }, region: '경기', status: '구직자', goal: 'startup', hours: 'h2', period: 'p3' };
  beforeAll(async () => {
    await resetDb();
    await prisma.certification.createMany({
      data: (raw as Row[]).filter((r) => r[0] !== 'industrial-safety').map(([id, name, field, qualType, challengeType, issuer, difficulty, tagline, passRule]) => ({ id, name, field, qualType, challengeType, issuer, difficulty, tagline, passRule, subjects: [] })),
    });
    app = await createApp();
  });
  afterAll(async () => { await app.close(); await prisma.$disconnect(); });

  it('로그인 없이 추천 TOP 5 · 로그에는 MBTI·지역명 없이 분류 응답만', async () => {
    const r = await http().post('/api/v1/finder/recommend').send(A).expect(200);
    expect(r.headers['cache-control']).toBe('no-store');
    expect(r.body.top).toHaveLength(5);
    expect(r.body.top[0]).toMatchObject({ qualificationType: expect.any(String), officialUrl: expect.stringMatching(/^https:\/\//), reasons: expect.any(Array) });
    expect(r.body.top.slice(0, 3).every((t: { field: string }) => t.field === 'beauty')).toBe(true);
    const run = await prisma.recommendationRun.findUniqueOrThrow({ where: { id: r.body.runId } });
    const logged = JSON.stringify(run);
    expect(logged).not.toContain('ENFP');
    expect(logged).not.toContain('경기');
    expect(logged).not.toContain('구직자');
    expect(run.input).toMatchObject({ region: true, goal: 'startup' });
  });

  it('입력 검증: 알 수 없는 필드는 거절, 허용 밖 값은 무시', async () => {
    await http().post('/api/v1/finder/recommend').send({ ...A, email: 'x@y.z' }).expect(400);
    const r = await http().post('/api/v1/finder/recommend').send({ interests: { hack: 3 }, goal: 'rich' }).expect(200);
    expect(r.body.starter).toBe(true);
  });

  it('꿈으로 찾기 · 직접 검색 · 선택지', async () => {
    const d = await http().get('/api/v1/finder/dream').query({ q: '카페를 창업하고 싶어요' }).expect(200);
    expect(d.body.roadmap.title).toBe('카페 창업');
    expect(d.body.roadmap.steps.map((s: { cert: { id: string } }) => s.cert.id)).toEqual(['barista', 'pastry', 'distribution']);
    expect((await http().get('/api/v1/finder/dream').query({ q: '우주비행사' }).expect(200)).body.roadmap).toBeNull();
    const s = await http().get('/api/v1/finder/search').query({ q: '바리스타' }).expect(200);
    expect(s.body.items[0]).toMatchObject({ by: '자격증명', record: { certId: 'barista' } });
    const o = await http().get('/api/v1/finder/options').expect(200);
    expect(o.body.regions).toContain('경기');
    await http().post('/api/v1/finder/events').send({ type: 'detail' }).expect(200);
    await http().post('/api/v1/finder/events').send({ type: 'hack' }).expect(400);
  });

  it('저장은 회원이 고를 때만 · 서버에서 다시 계산 · 본인만 보고 삭제 · 탈퇴 시 파기', async () => {
    const u = await signup(app), other = await signup(app);
    await http().post('/api/v1/me/finder/saved').send({ input: A }).expect(401);
    const s = await http().post('/api/v1/me/finder/saved').set(u.auth).send({ input: { ...A, top: [{ id: 'hack', score: 100 }] } });
    expect(s.status).toBe(400); // 클라이언트 순위는 받지 않음
    const ok = await http().post('/api/v1/me/finder/saved').set(u.auth).send({ input: A }).expect(201);
    const list = await http().get('/api/v1/me/finder/saved').set(u.auth).expect(200);
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0].top).toHaveLength(5);
    expect((await http().get('/api/v1/me/finder/saved').set(other.auth).expect(200)).body.items).toHaveLength(0);
    await http().delete(`/api/v1/me/finder/saved/${ok.body.id}`).set(other.auth).expect(404);
    await http().post('/api/v1/me/finder/saved').set(u.auth).send({ input: A }).expect(201);
    await http().delete('/api/v1/me').set(u.auth).send({ confirm: '탈퇴합니다' }).expect(204);
    expect(await prisma.savedRecommendation.count({ where: { userId: u.id } })).toBe(0);
  });

  it('관리자: 가중치(이력·감사 로그) · 태그 수정은 다음 추천부터 반영 · 기본값 복원', async () => {
    const op = await signup(app, { role: 'OPERATOR' }), user = await signup(app);
    await http().get('/api/v1/admin/finder').set(user.auth).expect(403);
    await http().put('/api/v1/admin/finder/weights').set(op.auth).send({ interest: 0, goal: 0, major: 0, env: 0, region: 0 }).expect(400);
    await http().put('/api/v1/admin/finder/weights').set(op.auth).send({ interest: 100, goal: 0, major: 0, env: 0, region: 0 }).expect(200);
    const only = await http().post('/api/v1/finder/recommend').send({ interests: { it: 3 }, goal: 'startup' }).expect(200);
    expect(only.body.eff).toMatchObject({ interest: 1, goal: 0 });
    await http().put('/api/v1/admin/finder/certs/florist').set(op.auth).send({ interests: 'it:1', jobs: '테스트 직무' }).expect(200);
    const r = await http().post('/api/v1/finder/recommend').send({ interests: { it: 3 } }).expect(200);
    expect(r.body.top.map((t: { certId: string }) => t.certId)).toContain('florist');
    expect(r.body.top.find((t: { certId: string }) => t.certId === 'florist').jobs).toEqual(['테스트 직무']);
    await http().delete('/api/v1/admin/finder/certs/florist').set(op.auth).expect(200);
    const a = await http().get('/api/v1/admin/finder').set(op.auth).expect(200);
    expect(a.body.weights.interest).toBe(100);
    expect(a.body.certs.find((c: { certId: string }) => c.certId === 'florist').customized).toBe(false);
    expect(a.body.metrics.runs).toBeGreaterThan(0);
    expect(a.body.logs.length).toBeGreaterThan(0);
    expect(await prisma.adminAuditLog.count({ where: { action: { in: ['FINDER_WEIGHTS_UPDATE', 'FINDER_TAG_UPDATE', 'FINDER_TAG_RESET'] } } })).toBe(3);
  });
});
