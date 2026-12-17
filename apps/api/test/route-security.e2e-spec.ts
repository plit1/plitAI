/**
 * 전 API 권한 전수 검사 (Phase 9 보안 점검)
 *  - 공개 API 는 검토된 목록과 정확히 일치해야 한다 (새 공개 API 는 이 목록에 추가하며 검토)
 *  - 로그인 필요 API 는 토큰 없이 401, 관리자 API 는 일반 회원 403, 최고관리자 API 는 운영자 403
 *  - 어떤 API 도 빈 입력·존재하지 않는 ID 로 서버 오류(5xx)를 내지 않는다
 */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp, prisma, resetDb, signup } from './helpers';
import { collectRoutes, concrete, RouteInfo } from './routes';

/** 검토 완료된 공개 API (2026-12-10). 추가 시 이유를 커밋 메시지에 남길 것 */
const REVIEWED_PUBLIC = [
  'GET /api/v1/finder/options',
  'GET /api/v1/finder/dream',
  'GET /api/v1/finder/search',
  'POST /api/v1/finder/recommend',
  'POST /api/v1/finder/events',
  'GET /api/v1/ads/:id',
  'POST /api/v1/ads/events',
  'GET /api/v1/ads/feed',
  'POST /api/v1/auth/login/mfa',
  'POST /api/v1/auth/login/mfa/recovery',
  'POST /api/v1/auth/login',
  'POST /api/v1/auth/logout',
  'GET /api/v1/auth/oauth/:provider/callback',
  'GET /api/v1/auth/oauth/:provider/start',
  'POST /api/v1/auth/password-reset/confirm',
  'POST /api/v1/auth/password-reset/request',
  'GET /api/v1/auth/providers',
  'POST /api/v1/auth/refresh',
  'POST /api/v1/auth/signup',
  'GET /api/v1/certifications/:id/exam-rounds',
  'GET /api/v1/certifications/:id',
  'GET /api/v1/certifications/meta',
  'GET /api/v1/certifications',
  'GET /api/v1/challenges/:id',
  'GET /api/v1/challenges',
  'GET /api/v1/challenges/upcoming', // 오픈 예정 회차 목록 (공개 카탈로그)
  'GET /api/v1/community/posts/:id',
  'GET /api/v1/community/posts',
  'GET /api/v1/health',
  'GET /api/v1/jobs/:id',
  'GET /api/v1/jobs',
  'GET /api/v1/mall/products',
  'GET /api/v1/open-run/:id',
  'GET /api/v1/open-run',
  'POST /api/v1/payments/webhooks/toss',
  'GET /api/v1/policy/plans',
  'GET /api/v1/referral/:code',
  'POST /api/v1/security/csp-report', // 브라우저 CSP 위반 보고 (저장 없음, 요약 로그만, 분당 30회)
  'GET /api/v1/startup/cert/:certId',
  'GET /api/v1/startup/meta',
  'GET /api/v1/startup/fund-notices',
  'GET /api/v1/startup/programs/:id',
  'GET /api/v1/startup/programs',
];

describe('전 API 권한 전수 검사', () => {
  let app: INestApplication;
  let routes: RouteInfo[];
  const call = (r: RouteInfo, auth?: Record<string, string>) => {
    const req = (request(app.getHttpServer()) as unknown as Record<string, (p: string) => request.Test>)[r.method.toLowerCase()](concrete(r.path));
    if (auth) req.set(auth);
    return ['POST', 'PUT', 'PATCH'].includes(r.method) ? req.send({}) : req;
  };
  beforeAll(async () => { await resetDb(); app = await createApp(); routes = collectRoutes(app); });
  afterAll(async () => { await app.close(); await prisma.$disconnect(); });

  it('엔드포인트 수집', () => { expect(routes.length).toBeGreaterThan(150); });

  it('공개 API = 검토된 목록', () => {
    const actual = routes.filter((r) => r.isPublic).map((r) => `${r.method} ${r.path}`).sort();
    expect(actual).toEqual([...REVIEWED_PUBLIC].sort());
  });

  it('로그인 필요 API 는 토큰 없이 모두 401', async () => {
    const bad: string[] = [];
    for (const r of routes.filter((x) => !x.isPublic)) {
      const res = await call(r);
      if (res.status !== 401) bad.push(`${r.method} ${r.path} → ${res.status}`);
    }
    expect(bad).toEqual([]);
  });

  it('관리자 API 는 일반 회원 403, 최고관리자 API 는 운영자 403', async () => {
    const user = await signup(app); const op = await signup(app, { role: 'OPERATOR' });
    const bad: string[] = [];
    for (const r of routes.filter((x) => x.roles.length)) {
      const res = await call(r, user.auth);
      if (res.status !== 403) bad.push(`USER ${r.method} ${r.path} → ${res.status}`);
      if (r.roles.every((x) => x === 'SUPER_ADMIN')) {
        const res2 = await call(r, op.auth);
        if (res2.status !== 403) bad.push(`OPERATOR ${r.method} ${r.path} → ${res2.status}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('빈 입력·없는 ID 로 서버 오류(5xx) 없음 — 공개(비로그인)·회원·최고관리자', async () => {
    const user = await signup(app); const sa = await signup(app, { role: 'SUPER_ADMIN' });
    const bad: string[] = [];
    for (const r of routes) {
      const who = r.isPublic ? undefined : r.roles.length ? sa.auth : user.auth;
      const res = await call(r, who);
      // 의도된 '준비 중' 안내(503 ...NOT_CONFIGURED: 소셜 로그인·공급사 키 미설정)는 제외, 처리 안 된 오류만 실패
      const intended = res.status === 503 && /NOT_CONFIGURED$/.test(res.body?.code ?? '');
      if (res.status >= 500 && !intended) bad.push(`${r.method} ${r.path} → ${res.status} ${JSON.stringify(res.body).slice(0, 120)}`);
    }
    expect(bad).toEqual([]);
  });
});
