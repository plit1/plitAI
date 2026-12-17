import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { hotp, currentStep } from '../src/common/totp';

// 이 파일은 관리자 MFA 강제(운영 기본값)를 켠 상태로 앱을 띄운다
process.env.ADMIN_MFA_REQUIRED = 'true';

describe('관리자 2단계 인증 (MFA) (e2e)', () => {
  let app: INestApplication;
  let h: typeof import('./helpers');
  const http = () => request(app.getHttpServer());
  const codeAt = (secret: string, offset = 0) => hotp(secret, currentStep() + offset);

  beforeAll(async () => { h = await import('./helpers'); await h.resetDb(); app = await h.createApp(); });
  afterAll(async () => { delete process.env.ADMIN_MFA_REQUIRED; await app.close(); await h.prisma.$disconnect(); });

  async function enrolledAdmin() {
    const a = await h.signup(app, { role: 'OPERATOR' });
    const e = await http().post('/api/v1/auth/mfa/enroll').set(a.auth).expect(201);
    expect(e.body.otpauthUrl).toMatch(/^otpauth:\/\/totp\/PLIT/);
    const c = await http().post('/api/v1/auth/mfa/confirm').set(a.auth).send({ code: codeAt(e.body.secret) }).expect(200);
    return { ...a, secret: e.body.secret as string, recoveryCodes: c.body.recoveryCodes as string[] };
  }

  it('MFA 없이 로그인한 관리자는 관리자 API 403 MFA_REQUIRED (일반 API 는 정상)', async () => {
    const a = await h.signup(app, { role: 'OPERATOR' });
    const r = await http().get('/api/v1/admin/stats').set(a.auth).expect(403);
    expect(r.body.code).toBe('MFA_REQUIRED');
    await http().get('/api/v1/me').set(a.auth).expect(200);
  });

  it('등록 → 비밀번호 로그인은 단계 토큰만 → OTP 로그인 후 관리자 API 허용, refresh 후에도 유지', async () => {
    const a = await enrolledAdmin();
    const stored = await h.prisma.user.findUniqueOrThrow({ where: { id: a.id } });
    expect(stored.mfaSecret).not.toContain(a.secret); // 암호화 저장

    const step1 = await http().post('/api/v1/auth/login').send({ email: a.email, password: 'abcd1234' }).expect(200);
    expect(step1.body).toMatchObject({ mfaRequired: true });
    expect(step1.body.accessToken).toBeUndefined();
    expect(step1.headers['set-cookie']).toBeUndefined();
    // 단계 토큰은 access 토큰으로 쓸 수 없음
    await http().get('/api/v1/me').set('Authorization', `Bearer ${step1.body.mfaToken}`).expect(401);

    await http().post('/api/v1/auth/login/mfa').send({ mfaToken: step1.body.mfaToken, code: '000000' }).expect(401);
    const step2 = await http().post('/api/v1/auth/login/mfa').send({ mfaToken: step1.body.mfaToken, code: codeAt(a.secret, 1) }).expect(200);
    await http().get('/api/v1/admin/stats').set('Authorization', `Bearer ${step2.body.accessToken}`).expect(200);

    const cookie = step2.headers['set-cookie'] as unknown as string[];
    const r = await http().post('/api/v1/auth/refresh').set('Cookie', cookie).expect(200);
    await http().get('/api/v1/admin/stats').set('Authorization', `Bearer ${r.body.accessToken}`).expect(200);
  });

  it('같은 OTP 코드 재사용 불가 (리플레이 차단)', async () => {
    // 30초 단계가 바뀌는 순간에 걸리면 '새 코드'가 되어 정상 통과하므로, 단계 끝 5초 이내면 다음 단계까지 기다린다
    const left = 30_000 - (Date.now() % 30_000);
    if (left < 5_000) await new Promise((r) => setTimeout(r, left + 200));
    const a = await enrolledAdmin(); // confirm 에서 현재 단계 사용됨
    const used = currentStep();
    const s = await http().post('/api/v1/auth/login').send({ email: a.email, password: 'abcd1234' }).expect(200);
    const r = await http().post('/api/v1/auth/login/mfa').send({ mfaToken: s.body.mfaToken, code: hotp(a.secret, used) }).expect(401);
    expect(r.body.code).toBe('MFA_CODE_REUSED');
  });

  it('OAuth state 등 다른 용도 JWT 를 Bearer 로 보내면 401 (500 아님)', async () => {
    const jwt = app.get((await import('@nestjs/jwt')).JwtService);
    const state = await jwt.signAsync({ p: 'KAKAO', consents: [], redirect: '/', n: 'x' });
    await http().get('/api/v1/me').set('Authorization', `Bearer ${state}`).expect(401);
  });

  it('MFA 해제는 코드 필요 + 모든 세션 폐기 / 최고관리자 초기화는 감사 로그', async () => {
    const a = await enrolledAdmin();
    await http().post('/api/v1/auth/mfa/disable').set(a.auth).send({ code: '123456' }).expect(401);
    await http().post('/api/v1/auth/mfa/disable').set(a.auth).send({ code: codeAt(a.secret, 1) }).expect(200);
    await http().post('/api/v1/auth/refresh').set('Cookie', a.cookie).expect(401);

    const b = await enrolledAdmin();
    const sa = await h.signup(app, { role: 'SUPER_ADMIN' });
    const e = await http().post('/api/v1/auth/mfa/enroll').set(sa.auth).expect(201);
    await http().post('/api/v1/auth/mfa/confirm').set(sa.auth).send({ code: codeAt(e.body.secret) }).expect(200);
    const s1 = await http().post('/api/v1/auth/login').send({ email: sa.email, password: 'abcd1234' }).expect(200);
    const s2 = await http().post('/api/v1/auth/login/mfa').send({ mfaToken: s1.body.mfaToken, code: codeAt(e.body.secret, 1) }).expect(200);
    const auth = { Authorization: `Bearer ${s2.body.accessToken}` };
    await http().post(`/api/v1/admin/users/${sa.id}/mfa/reset`).set(auth).send({ reason: '본인' }).expect(400);
    await http().post(`/api/v1/admin/users/${b.id}/mfa/reset`).set(auth).send({ reason: 'OTP 기기 분실' }).expect(201);
    expect((await h.prisma.user.findUniqueOrThrow({ where: { id: b.id } })).mfaEnabledAt).toBeNull();
    expect(await h.prisma.mfaRecoveryCode.count({ where: { userId: b.id } })).toBe(0); // 복구 코드도 삭제
    expect(await h.prisma.adminAuditLog.count({ where: { action: 'USER_MFA_RESET', targetId: b.id } })).toBe(1);
  });

  it('복구 코드: 등록 시 10개 1회 표시(해시 저장) → OTP 대신 로그인 1회용 → 재발급 시 이전 코드 폐기', async () => {
    const a = await enrolledAdmin();
    expect(a.recoveryCodes).toHaveLength(10);
    expect(new Set(a.recoveryCodes).size).toBe(10);
    a.recoveryCodes.forEach((c) => expect(c).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/));
    const rows = await h.prisma.mfaRecoveryCode.findMany({ where: { userId: a.id } });
    expect(rows.map((r) => r.codeHash).join()).not.toContain(a.recoveryCodes[0].replace(/-/g, ''));
    expect((await http().get('/api/v1/auth/mfa').set(a.auth).expect(200)).body).toMatchObject({ enabled: true, recoveryRemaining: 10 });

    const step = async () => (await http().post('/api/v1/auth/login').send({ email: a.email, password: 'abcd1234' }).expect(200)).body.mfaToken as string;
    // 소문자·하이픈 없이 입력해도 인정, 같은 코드 두 번은 거절
    const loose = a.recoveryCodes[0].toLowerCase().replace(/-/g, ' ');
    const ok = await http().post('/api/v1/auth/login/mfa/recovery').send({ mfaToken: await step(), recoveryCode: loose }).expect(200);
    expect(ok.body).toMatchObject({ recoveryRemaining: 9 });
    expect(ok.body.accessToken).toBeTruthy();
    await http().get('/api/v1/admin/stats').set('Authorization', `Bearer ${ok.body.accessToken}`).expect(200); // MFA 세션
    expect((await http().post('/api/v1/auth/login/mfa/recovery').send({ mfaToken: await step(), recoveryCode: a.recoveryCodes[0] }).expect(401)).body.code).toBe('MFA_RECOVERY_INVALID');
    expect((await http().post('/api/v1/auth/login/mfa/recovery').send({ mfaToken: 'x'.repeat(30), recoveryCode: a.recoveryCodes[1] }).expect(401)).body.code).toBe('MFA_TOKEN_INVALID');
    const n = await h.prisma.notification.findFirst({ where: { userId: a.id, type: 'MFA_RECOVERY_USED' } });
    expect(n?.body).toContain('남은 복구 코드 9개');

    // 재발급: 현재 OTP 필요, 이전 코드 무효
    await new Promise((r) => setTimeout(r, Math.max(0, 30_000 - (Date.now() % 30_000)) + 200)); // 다음 OTP 단계
    const re = await http().post('/api/v1/auth/mfa/recovery-codes').set(a.auth).send({ code: codeAt(a.secret) }).expect(201);
    expect(re.body.recoveryCodes).toHaveLength(10);
    expect((await http().post('/api/v1/auth/login/mfa/recovery').send({ mfaToken: await step(), recoveryCode: a.recoveryCodes[1] }).expect(401)).body.code).toBe('MFA_RECOVERY_INVALID');
    await http().post('/api/v1/auth/login/mfa/recovery').send({ mfaToken: await step(), recoveryCode: re.body.recoveryCodes[0] }).expect(200);

  }, 60_000);
});
