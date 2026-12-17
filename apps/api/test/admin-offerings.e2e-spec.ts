import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from './helpers';

describe('관리자 회차 목록: 비공개·취소·숨김 포함 (e2e)', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());
  const day = (n: number) => new Date(Date.now() + n * 86400000);
  let admin: Awaited<ReturnType<typeof signup>>;
  const ids = (b: any[]) => b.map((o) => o.id).sort();

  beforeAll(async () => {
    await resetDb(); app = await createApp();
    admin = await signup(app, { role: 'OPERATOR' });
    const base = { certId: 'industrial-safety', round: '2027년 9회차', examDate: day(90), durationDays: 56 };
    await prisma.challengeOffering.createMany({ data: [
      { ...base, id: 'ao-open', status: 'open', recruitEnd: day(10) },
      { ...base, id: 'ao-past', status: 'open', recruitEnd: day(-3) },
      { ...base, id: 'ao-draft', status: 'draft', recruitEnd: day(10) },
      { ...base, id: 'ao-cancel', status: 'cancelled', recruitEnd: day(10) },
      { ...base, id: 'ao-hidden', status: 'open', recruitEnd: day(10), hidden: true },
    ] });
  });
  afterAll(async () => { await app.close(); await prisma.$disconnect(); });

  it('탭별 조회: 모집 중(마감일 지남 제외)·마감·비공개·취소·숨김', async () => {
    const get = async (tab: string) => (await http().get(`/api/v1/admin/offerings?tab=${tab}`).set(admin.auth).expect(200)).body.filter((o: any) => o.id.startsWith('ao-'));
    expect(ids(await get('open'))).toEqual(['ao-open']);
    expect(ids(await get('closed'))).toEqual(['ao-past']);
    expect(ids(await get('draft'))).toEqual(['ao-draft']);
    expect(ids(await get('cancelled'))).toEqual(['ao-cancel']);
    const hidden = await get('hidden');
    expect(ids(hidden)).toEqual(['ao-hidden']);
    expect(hidden[0]).toMatchObject({ hidden: true, certName: expect.any(String) });
    await http().get('/api/v1/admin/offerings?tab=nope').set(admin.auth).expect(400);
  });

  it('공개 목록에는 비공개·취소·숨김 회차가 나오지 않고, 일반 회원은 관리자 목록 접근 불가', async () => {
    const pub = ids((await http().get('/api/v1/challenges').expect(200)).body);
    for (const id of ['ao-draft', 'ao-hidden']) expect(pub).not.toContain(id);
    const u = await signup(app);
    await http().get('/api/v1/admin/offerings').set(u.auth).expect(403);
    await http().get('/api/v1/admin/offerings').expect(401);
  });
});
