import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { OpenAlertService } from '../src/modules/challenges/open-alert.service';
import { createApp, prisma, resetDb, signup } from './helpers';

describe('오픈 예정 회차 · 오픈 알림 신청 (e2e)', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());
  const day = (n: number) => new Date(Date.now() + n * 86400000);
  let admin: Awaited<ReturnType<typeof signup>>;

  beforeAll(async () => {
    await resetDb(); app = await createApp();
    admin = await signup(app, { role: 'SUPER_ADMIN' });
  });
  afterAll(async () => { await app.close(); await prisma.$disconnect(); });

  it('관리자 등록 검증: 오픈 예정은 모집 시작 시각 필수·마감보다 앞서야 함', async () => {
    const base = { certId: 'industrial-safety', round: '2027년 2회차', recruitEnd: day(30).toISOString(), examDate: day(90).toISOString(), durationDays: 56, status: 'upcoming' };
    expect((await http().post('/api/v1/admin/offerings').set(admin.auth).send({ ...base, id: 'is-up-x' }).expect(400)).body.code).toBe('OPENS_AT_REQUIRED');
    expect((await http().post('/api/v1/admin/offerings').set(admin.auth).send({ ...base, id: 'is-up-x', opensAt: day(31).toISOString() }).expect(400)).body.code).toBe('OPENS_AT_AFTER_RECRUIT_END');
    await http().post('/api/v1/admin/offerings').set(admin.auth).send({ ...base, id: 'is-up-1', opensAt: day(7).toISOString() }).expect(201);
    await http().post('/api/v1/admin/offerings').set(admin.auth).send({ ...base, id: 'is-up-2', round: '2027년 3회차', opensAt: day(3).toISOString() }).expect(201);
  });

  it('오픈 예정은 전체 목록에서 빠지고 오픈 예정 목록에 오픈일 가까운 순으로, 참여는 불가', async () => {
    const all = (await http().get('/api/v1/challenges').expect(200)).body.map((o: any) => o.id);
    expect(all).not.toContain('is-up-1');
    expect((await http().get('/api/v1/challenges?status=upcoming').expect(200)).body.map((o: any) => o.id).sort()).toEqual(['is-up-1', 'is-up-2']); // 관리자 화면 '오픈 예정' 탭
    const up = (await http().get('/api/v1/challenges/upcoming').expect(200)).body;
    expect(up.map((o: any) => o.id)).toEqual(['is-up-2', 'is-up-1']);
    expect(up[0]).toMatchObject({ status: 'upcoming', openInDays: 3, free: { joined: 0 } });
    expect((await http().get('/api/v1/challenges/is-up-1').expect(200)).body).toMatchObject({ status: 'upcoming', openInDays: 7 }); // 상세: 'N일 후 모집 시작'
    const u = await signup(app);
    expect((await http().post('/api/v1/challenges/is-up-1/join').set(u.auth).send({ plan: 'FREE' }).expect(400)).body.code).toBe('RECRUIT_CLOSED');
  });

  it('알림 신청·해제: 로그인 필요, 중복 신청 1건, 오픈 예정이 아니면 거절', async () => {
    await http().put('/api/v1/challenges/is-up-1/open-alert').expect(401);
    const u = await signup(app);
    await http().put('/api/v1/challenges/is-up-1/open-alert').set(u.auth).expect(200);
    await http().put('/api/v1/challenges/is-up-1/open-alert').set(u.auth).expect(200);
    expect((await http().get('/api/v1/me/open-alerts').set(u.auth).expect(200)).body).toEqual(['is-up-1']);
    expect(await prisma.openAlert.count({ where: { offeringId: 'is-up-1' } })).toBe(1);
    expect((await http().put('/api/v1/challenges/is-open/open-alert').set(u.auth).expect(400)).body.code).toBe('NOT_UPCOMING');
    await http().put('/api/v1/challenges/nope/open-alert').set(u.auth).expect(404);
    await http().delete('/api/v1/challenges/is-up-1/open-alert').set(u.auth).expect(200);
    expect((await http().get('/api/v1/me/open-alerts').set(u.auth).expect(200)).body).toEqual([]);
  });

  it('모집 시작 시각 도달 → 자동 오픈 + 신청자에게 알림 1회 (재실행해도 중복 없음), 참여 가능', async () => {
    const a = await signup(app), b = await signup(app), c = await signup(app);
    await http().put('/api/v1/challenges/is-up-2/open-alert').set(a.auth).expect(200);
    await http().put('/api/v1/challenges/is-up-2/open-alert').set(b.auth).expect(200);
    const svc = app.get(OpenAlertService);
    expect(await svc.openDue(day(2))).toEqual({ opened: 0, notified: 0 }); // 아직 아님
    expect(await svc.openDue(day(4))).toEqual({ opened: 1, notified: 2 });
    expect(await svc.openDue(day(4))).toEqual({ opened: 0, notified: 0 });
    expect((await prisma.challengeOffering.findUnique({ where: { id: 'is-up-2' } }))!.status).toBe('open');
    const na = (await http().get('/api/v1/me/notifications').set(a.auth).expect(200)).body;
    const items = na.items ?? na;
    expect(items.filter((n: any) => n.type === 'OFFERING_OPENED')).toHaveLength(1);
    expect(items[0]).toMatchObject({ title: '산업안전기사 2027년 3회차 모집이 시작됐어요', link: '/challenges/is-up-2' });
    expect(await prisma.notification.count({ where: { userId: c.id } })).toBe(0);
    await http().post('/api/v1/challenges/is-up-2/join').set(c.auth).send({ plan: 'FREE' }).expect(201);
  });

  it('관리자 수동 오픈(오픈 예정 → 모집 중)도 신청자에게 알림, 감사 로그에 알림 수 기록', async () => {
    const u = await signup(app);
    await http().put('/api/v1/challenges/is-up-1/open-alert').set(u.auth).expect(200);
    await http().patch('/api/v1/admin/offerings/is-up-1').set(admin.auth).send({ status: 'open' }).expect(200);
    expect(await prisma.notification.count({ where: { userId: u.id, type: 'OFFERING_OPENED' } })).toBe(1);
    const log = await prisma.adminAuditLog.findFirst({ where: { targetId: 'is-up-1', action: 'OFFERING_UPDATE' }, orderBy: { createdAt: 'desc' } });
    expect((log!.after as any).openAlertsNotified).toBe(1);
  });

  it('탈퇴하면 알림 신청 기록 삭제', async () => {
    await http().post('/api/v1/admin/offerings').set(admin.auth).send({ id: 'is-up-3', certId: 'industrial-safety', round: '4회차', recruitEnd: day(30).toISOString(), examDate: day(90).toISOString(), durationDays: 56, status: 'upcoming', opensAt: day(5).toISOString() }).expect(201);
    const u = await signup(app);
    await http().put('/api/v1/challenges/is-up-3/open-alert').set(u.auth).expect(200);
    await http().delete('/api/v1/me').set(u.auth).send({ confirm: '탈퇴합니다' }).expect(204);
    expect(await prisma.openAlert.count({ where: { userId: u.id } })).toBe(0);
  });
});
