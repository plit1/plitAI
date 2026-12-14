import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from './helpers';

describe('나의 시험정보 (수험번호 암호화 저장)', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());
  beforeAll(async () => { await resetDb(); app = await createApp(); });
  afterAll(async () => { await app.close(); await prisma.$disconnect(); });

  async function enrolled() {
    const u = await signup(app);
    const j = await http().post('/api/v1/challenges/is-open/join').set(u.auth).send({ plan: 'FREE' }).expect(201);
    return { ...u, enrollmentId: j.body.enrollment.id as string };
  }
  const url = (e: string, s = '') => `/api/v1/enrollments/${e}/exam-info${s}`;

  it('국가기술 → 필기·실기 2단계, 첫 단계는 회차 시험일·공식 회차 일정 사용', async () => {
    const u = await enrolled();
    const off = await prisma.challengeOffering.findUniqueOrThrow({ where: { id: 'is-open' } });
    await prisma.examRound.create({ data: { certId: 'industrial-safety', label: '2027년 1회', examDate: off.examDate, applyStart: new Date(Date.now() - 2 * 86400000), applyEnd: new Date(Date.now() + 3 * 86400000), resultDate: new Date(off.examDate.getTime() + 30 * 86400000) } });
    const v = await http().get(url(u.enrollmentId)).set(u.auth).expect(200);
    expect(v.headers['cache-control']).toBe('no-store');
    expect(v.body.stages.map((s: { key: string }) => s.key)).toEqual(['WRITTEN', 'PRACTICAL']);
    expect(v.body.stages[0]).toMatchObject({ status: 'NOT_REGISTERED', phase: 'APPLYING', scheduleSource: '운영자 입력', final: false });
    expect(v.body.stages[0].applyStart).toBeTruthy();
    expect(v.body.stages[1]).toMatchObject({ examDate: null, phase: 'APPLY_UNKNOWN', final: true });
    expect(v.body.officialSite.url).toBe('https://www.q-net.or.kr');
  });

  it('등록: 동의 필수 · 주민번호 거절 · 저장은 암호문만 · 화면은 마스킹 · 번호 보기는 본인만', async () => {
    const u = await enrolled();
    expect((await http().put(url(u.enrollmentId, '/WRITTEN')).set(u.auth).send({ examNo: 'A1234567' }).expect(400)).body.code).toBe('CONSENT_REQUIRED');
    expect((await http().put(url(u.enrollmentId, '/WRITTEN')).set(u.auth).send({ examNo: '900101-1234567', consent: true }).expect(400)).body.code).toBe('INVALID_EXAM_NO');
    expect((await http().put(url(u.enrollmentId, '/NOPE')).set(u.auth).send({ examNo: 'A1234567', consent: true }).expect(400)).body.code).toBe('INVALID_STAGE');
    const s = await http().put(url(u.enrollmentId, '/WRITTEN')).set(u.auth).send({ examNo: 'A1234567', applied: 'YES', consent: true }).expect(200);
    expect(s.body.stages[0]).toMatchObject({ status: 'REGISTERED', reg: { masked: 'A1••••67', applied: 'YES', ticket: 'UNKNOWN' } });
    expect(JSON.stringify(s.body)).not.toContain('A1234567');
    const row = await prisma.examRegistration.findFirstOrThrow({ where: { enrollmentId: u.enrollmentId } });
    expect(row.examNoEnc).toMatch(/^p1:/);
    expect(row.examNoEnc).not.toContain('A1234567');
    expect(JSON.stringify(row.history)).not.toContain('A1234567');
    // 수정은 동의 재요구 없음
    await http().put(url(u.enrollmentId, '/WRITTEN')).set(u.auth).send({ examNo: 'B7654321' }).expect(200);
    const rv = await http().post(url(u.enrollmentId, '/WRITTEN/reveal')).set(u.auth).expect(200);
    expect(rv.body.examNo).toBe('B7654321');
    // 다른 회원은 볼 수 없음
    const other = await signup(app);
    await http().get(url(u.enrollmentId)).set(other.auth).expect(404);
    await http().post(url(u.enrollmentId, '/WRITTEN/reveal')).set(other.auth).expect(404);
    await http().get(url(u.enrollmentId)).expect(401);
    // 삭제
    await http().delete(url(u.enrollmentId, '/WRITTEN')).set(u.auth).expect(200);
    expect(await prisma.examRegistration.count({ where: { enrollmentId: u.enrollmentId } })).toBe(0);
  });

  it('시험 뒤 상태: 앞 단계는 결과 대기, 마지막 단계는 합격 인증 상태 반영 · 승인 뒤 잠김', async () => {
    const u = await enrolled();
    await http().put(url(u.enrollmentId, '/WRITTEN')).set(u.auth).send({ examNo: 'W0001', consent: true }).expect(200);
    await http().put(url(u.enrollmentId, '/PRACTICAL')).set(u.auth).send({ examNo: 'P0001', consent: true }).expect(200);
    await prisma.challengeOffering.update({ where: { id: 'is-open' }, data: { examDate: new Date(Date.now() - 86400000) } });
    let v = (await http().get(url(u.enrollmentId)).set(u.auth).expect(200)).body;
    expect(v.stages[0].status).toBe('WAITING_FOR_RESULT');
    expect(v.stages[1].status).toBe('REGISTERED'); // 실기 일정 미확인
    await prisma.passVerification.create({ data: { enrollmentId: u.enrollmentId, userId: u.id, examNumber: 'x', evidenceKey: 'k', status: 'APPROVED' } as never });
    v = (await http().get(url(u.enrollmentId)).set(u.auth).expect(200)).body;
    expect(v.locked).toBe(true);
    expect(v.stages[1].status).toBe('VERIFIED_PASS');
    expect((await http().put(url(u.enrollmentId, '/PRACTICAL')).set(u.auth).send({ examNo: 'P0002' }).expect(400)).body.code).toBe('EXAM_INFO_LOCKED');
    await prisma.challengeOffering.update({ where: { id: 'is-open' }, data: { examDate: new Date(Date.now() + 60 * 86400000) } });
  });

  it('탈퇴 시 수험번호 즉시 파기', async () => {
    const u = await enrolled();
    await http().put(url(u.enrollmentId, '/WRITTEN')).set(u.auth).send({ examNo: 'Z9999', consent: true }).expect(200);
    await http().delete('/api/v1/me').set(u.auth).send({ confirm: '탈퇴합니다' }).expect(204);
    expect(await prisma.examRegistration.count({ where: { userId: u.id } })).toBe(0);
  });
});
