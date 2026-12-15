// 스테이징 점검 (실제 배포 주소 대상, DB 직접 접근 없음)
//   WEB=https://xxxx.cloudfront.net MODE=quick|full node e2e/staging-check.mjs
//   quick: 읽기 전용 (매 배포 후 자동) — 데이터를 만들지 않음
//   full : + 점검용 테스트 회원 2명으로 가입·참여·학습·모의 결제·실시간 채팅·권한 확인 (요청 시)
// 점검 회원은 example.com 메일·닉네임 '점검A/B' 로 만들어 실사용자와 구분한다.
import { createRequire } from 'module';
import { mkdirSync } from 'fs';
const require = createRequire(process.env.PW_DIR ? `${process.env.PW_DIR}/` : import.meta.url);
const { chromium, devices } = require('playwright');

const WEB = (process.env.WEB || 'http://localhost:3000').replace(/\/$/, '');
const MODE = process.env.MODE || 'quick';
const OUT = process.env.SHOTS || 'e2e/screenshots/staging';
let ROOM = process.env.ROOM || ''; // 비우면 모집 중인 회차를 API 로 고른다 (스테이징 데이터 날짜가 지나도 점검 가능)
const EXTRA = process.env.ORIGIN_HEADER ? { 'X-Origin-Verify': process.env.ORIGIN_HEADER } : {}; // 로컬 리허설용 (CloudFront 대신)
const HTTPS = WEB.startsWith('https://');
mkdirSync(OUT, { recursive: true });
const results = [];
const ok = (n, m) => { results.push(['✓', n, m]); console.log(`✓ [${n}] ${m}`); };
const fail = (m) => { throw new Error(m); };
const api = async (path, init = {}) => {
  const r = await fetch(`${WEB}/api/v1${path}`, { ...init, headers: { ...EXTRA, ...(init.headers || {}) }, redirect: 'manual' });
  let body = null; try { body = await r.json(); } catch { /* not json */ }
  return { status: r.status, headers: r.headers, body };
};

const browser = await chromium.launch();
const pageErrors = [];
const pages = [];
const apiFailures = [];
const cspViolations = new Set(); // CSP(보고 전용) 위반 — 강제 전환 전 검토용, 실패로 보지 않음
const refreshLog = []; // 로그인 연장 요청 순서 진단: [화면, 보낸 시각, 보낸 쿠키 앞 8자, 상태, 받은 쿠키 앞 8자]
const t0 = Date.now();
const short = (v) => (v ? v.slice(0, 8) : '-');
const newPage = async (opts = {}) => {
  const ctx = await browser.newContext({ ...opts, extraHTTPHeaders: EXTRA });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => pageErrors.push(e.message));
  p.on('console', (m) => { const t = m.text(); if (/Content Security Policy/i.test(t)) cspViolations.add(t.replace(/\s+/g, ' ').slice(0, 200)); });
  p.on('request', (r) => {
    if (r.url().endsWith('/auth/refresh')) {
      const ck = /plit_rt=([^;]+)/.exec(r.headers()['cookie'] || '')?.[1];
      r._diag = { page: pages.length + 1, at: Date.now() - t0, sent: short(ck) };
    }
  });
  p.on('requestfinished', async (r) => {
    if (r.url().endsWith('/auth/refresh') && r._diag) {
      const res = await r.response();
      const sc = res ? /plit_rt=([^;]+)/.exec((await res.allHeaders())['set-cookie'] || '')?.[1] : null;
      refreshLog.push(`화면${r._diag.page} +${r._diag.at}ms 보냄=${r._diag.sent} → ${res?.status()} 받음=${short(sc)}`);
    }
  });
  p.on('requestfailed', (r) => { if (r.url().includes('/api/')) apiFailures.push(`${r.method()} ${new URL(r.url()).pathname} → 네트워크 실패 ${r.failure()?.errorText}`); });
  // 실패 원인 파악용: 4xx/5xx API 응답 기록 (본문 일부)
  p.on('response', async (r) => {
    if (r.url().includes('/api/') && r.status() >= 400) {
      let b = ''; try { b = (await r.text()).slice(0, 200); } catch { /* ignore */ }
      apiFailures.push(`${r.request().method()} ${new URL(r.url()).pathname} → ${r.status()} ${b}`);
    }
  });
  pages.push(p);
  return p;
};

try {
  // ── 기본 점검 (읽기 전용) ──
  const health = await api('/health');
  if (health.status !== 200 || health.body?.status !== 'ok') fail(`API 상태 이상: ${health.status}`);
  ok('Q1', 'API 상태 정상');

  if (HTTPS) {
    const plain = await fetch(WEB.replace('https://', 'http://') + '/', { redirect: 'manual' });
    if (![301, 302, 307, 308].includes(plain.status) || !plain.headers.get('location')?.startsWith('https://')) fail(`HTTP→HTTPS 이동 안 됨: ${plain.status}`);
    const home = await fetch(WEB + '/');
    if (!home.headers.get('strict-transport-security')) fail('HSTS 보안 헤더 없음');
    ok('Q2', 'HTTP 접속은 HTTPS 로 이동, HSTS 보안 헤더 적용');
  } else ok('Q2', '(로컬 리허설 — HTTPS 점검 생략)');

  const [certs, jobs, progs, mall, ads] = await Promise.all([api('/certifications'), api('/jobs'), api('/startup/programs'), api('/mall/products'), api('/ads/feed')]);
  const counts = { 자격증: certs.body?.total, 공고: jobs.body?.total, 지원사업: progs.body?.total, 포인트몰: mall.body?.items?.length, 광고: ads.body?.campaigns?.length };
  if (!(counts.자격증 >= 50 && counts.공고 > 0 && counts.지원사업 > 0 && counts.포인트몰 > 0 && counts.광고 > 0)) fail(`기본 데이터 부족: ${JSON.stringify(counts)}`);
  ok('Q3', `기본 데이터 ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(' · ')}`);

  const [me, admin] = await Promise.all([api('/me'), api('/admin/users')]);
  if (me.status !== 401 || admin.status !== 401) fail(`비로그인 차단 실패: /me ${me.status}, /admin ${admin.status}`);
  ok('Q4', '로그인 없이 내 정보·관리자 API 접근 → 401 차단');

  const p = await newPage();
  await p.goto(`${WEB}/`); // v3.0 홈: 전체 챌린지 카드 + 광고 카드
  const all = p.locator('section[aria-labelledby="all-title"] .grid');
  await all.getByTestId('ad-card').first().waitFor({ timeout: 30000 });
  const adCards = await all.getByTestId('ad-card').count();
  const cards = (await all.locator(':scope > *').count()) - adCards;
  if (cards < 10 || adCards < 1) fail(`홈 전체 챌린지 이상: 카드 ${cards}, 광고 ${adCards}`);
  const asset = await p.evaluate(() => [...document.querySelectorAll('script[src*="/_next/static/"]')].map((s) => s.src)[0]);
  if (asset) {
    const a = await fetch(asset, { headers: EXTRA });
    if (a.status !== 200) fail(`정적 파일 응답 ${a.status}`);
  }
  await p.screenshot({ path: `${OUT}/home.png`, fullPage: false });
  ok('Q5', `홈 전체 챌린지 (카드 ${cards}개, 광고 ${adCards}개), 정적 파일 정상`);

  const m = await newPage({ ...devices['iPhone 13'] });
  await m.goto(`${WEB}/`);
  await m.waitForLoadState('networkidle');
  if (await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) fail('모바일 가로 스크롤 발생');
  await m.screenshot({ path: `${OUT}/mobile-home.png`, fullPage: true });
  ok('Q6', '모바일(iPhone 13) 홈 화면 — 가로 스크롤 없음');

  // ── 전체 점검 (점검용 회원 생성) ──
  if (MODE === 'full') {
    if (!ROOM) {
      const list = (await api('/challenges')).body ?? [];
      const pick = list.find((o) => o.id === 'industrial-safety-2027-1' && o.status === 'open' && o.recruitDaysLeft >= 1 && o.free.remaining > 0 && o.premium.remaining > 0)
        ?? list.find((o) => o.status === 'open' && o.recruitDaysLeft >= 1 && o.free.remaining > 0 && o.premium.remaining > 0);
      if (!pick) fail('모집 중이고 자리가 남은 챌린지가 없어요 (스테이징 기본 데이터 확인 필요)');
      ROOM = pick.id; console.log(`  점검 회차: ${ROOM}`);
    }
    const stamp = `${Date.now()}`;
    const signup = async (page, tag) => {
      await page.goto(`${WEB}/signup`); await page.waitForLoadState('networkidle');
      await page.getByLabel('이메일').fill(`plit-check+${stamp}${tag}@example.com`);
      await page.getByLabel(/비밀번호/).fill(`Check${stamp.slice(-6)}x`);
      await page.getByLabel(/닉네임/).fill(`점검${tag}`);
      await page.getByLabel('전체 동의').check();
      await page.getByRole('button', { name: '가입하기' }).click();
      await page.waitForURL((u) => u.pathname === '/finder', { timeout: 30000 });
    };
    const A = await newPage(); const B = await newPage();
    await signup(A, 'A'); await signup(B, 'B');
    await A.getByText('3,500P').first().waitFor();
    const rt = (await A.context().cookies()).find((c) => c.name === 'plit_rt');
    if (!rt?.httpOnly || rt.sameSite !== 'Strict' || (HTTPS && !rt.secure)) fail(`로그인 쿠키 보안 속성 이상: ${JSON.stringify({ httpOnly: rt?.httpOnly, secure: rt?.secure, sameSite: rt?.sameSite })}`);
    ok('F1', '가입 2명 → 가입 축하 3,500P, 로그인 쿠키 HttpOnly·Secure·SameSite=Strict');

    // 새로고침(페이지 새로 열기) 후에도 로그인 유지 — refresh 쿠키로 access 토큰 재발급
    const before = apiFailures.length;
    await A.reload(); await A.waitForLoadState('networkidle');
    const loggedIn = await A.getByRole('button', { name: '로그아웃' }).isVisible();
    if (!loggedIn) {
      const direct = await A.evaluate(async () => { const r = await fetch('/api/v1/auth/refresh', { method: 'POST', credentials: 'same-origin' }); return `${r.status} ${(await r.text()).slice(0, 200)}`; });
      const ck = (await A.context().cookies()).filter((c) => c.name === 'plit_rt').map((c) => ({ path: c.path, secure: c.secure, sameSite: c.sameSite, expires: c.expires }));
      fail(`새로고침 후 로그아웃됨 — 직접 재발급 시도: ${direct} / 쿠키: ${JSON.stringify(ck)} / 새로고침 중 API 오류: ${apiFailures.slice(before).join(' | ') || '없음'}`);
    }
    ok('F1b', '새로고침해도 로그인 유지 (재발급 쿠키 정상)');

    await A.goto(`${WEB}/challenges/${ROOM}/join`);
    await A.getByRole('button', { name: '0원으로 플릿런 참여하기' }).click();
    await A.getByRole('link', { name: '챌린지 대시보드로' }).click();
    await A.waitForURL('**/dashboard/**');
    await A.getByRole('link', { name: '오늘 공부 시작' }).click();
    await A.waitForURL('**/clear-management/**/study');
    await A.getByRole('button', { name: '시작', exact: true }).click();
    await A.getByRole('button', { name: '일시정지' }).waitFor();
    await A.waitForTimeout(65_000); // 실제 1분 이상 공부해야 기록됨
    await A.getByRole('button', { name: '공부 완료' }).click();
    await A.getByText(/Mission CLEAR! 1분 기록/).waitFor();
    ok('F2', '플릿런 참여 → 실제 1분 공부 기록 → Mission CLEAR·XP');

    await B.goto(`${WEB}/challenges/${ROOM}`);
    await B.getByRole('button', { name: '플릿 부스터 패스로 참여하기' }).first().click();
    await B.getByRole('button', { name: /플릿 부스터 패스 구매하고 참여하기/ }).click();
    await B.getByRole('button', { name: /테스트 결제$/ }).click();
    await B.waitForURL('**/dashboard/**', { timeout: 30000 });
    await B.getByText('플릿 부스터 패스').first().waitFor();
    ok('F3', '부스터 패스 모의 결제(실결제 아님) → 패스 발급 → 대시보드');

    await A.goto(`${WEB}/study-room/${ROOM}`); await B.goto(`${WEB}/study-room/${ROOM}`);
    await A.getByText('실시간 연결됨').waitFor({ timeout: 30000 }); await B.getByText('실시간 연결됨').waitFor({ timeout: 30000 });
    const msg = `점검 메시지 ${stamp.slice(-5)}`;
    await A.getByLabel('메시지').fill(msg);
    await A.getByRole('button', { name: '보내기' }).click();
    await B.getByText(msg).waitFor({ timeout: 10000 });
    ok('F4', 'CloudFront 경유 실시간 채팅 (A → B 즉시 수신)');

    const forbidden = await A.evaluate(async () => (await fetch('/api/v1/admin/users')).status);
    if (![401, 403].includes(forbidden)) fail(`일반 회원 관리자 API 접근 ${forbidden}`);
    await A.goto(`${WEB}/admin`);
    await A.waitForURL((u) => u.pathname !== '/admin', { timeout: 15000 });
    ok('F5', '일반 회원 → 관리자 화면·API 차단');

    await A.goto(`${WEB}/my`);
    await A.getByRole('button', { name: '로그아웃' }).click();
    await A.goto(`${WEB}/my`);
    await A.waitForURL((u) => u.pathname === '/login', { timeout: 15000 });
    ok('F6', '로그아웃 → 다시 로그인 필요');
  }

  if (pageErrors.length) fail(`화면 스크립트 오류 ${pageErrors.length}건: ${pageErrors.slice(0, 3).join(' | ')}`);
  console.log(`CSP 보고 전용 위반: ${cspViolations.size ? '\n  ' + [...cspViolations].join('\n  ') : '없음'}`);
  console.log(`\nSTAGING CHECK PASSED (${MODE}, ${results.length}개 항목)`);
} catch (e) {
  console.error(`\nSTAGING CHECK FAILED: ${e.message.split('\n')[0]}`);
  const why = e.message.split('\n').filter((l) => /intercepts|not visible|not enabled|waiting for|resolved to/.test(l)).slice(0, 6);
  if (why.length) console.error(`  상세:\n    ${why.join('\n    ')}`);
  for (const [i, p] of pages.entries()) {
    try {
      console.error(`  화면${i + 1}: ${p.url()}`);
      const alerts = await p.locator('[role=alert]').allInnerTexts();
      if (alerts.length) console.error(`    안내 문구: ${alerts.join(' / ')}`);
      console.error(`    본문: ${(await p.locator('main').innerText({ timeout: 2000 }).catch(() => '')).replace(/\s+/g, ' ').slice(0, 400)}`);
      await p.screenshot({ path: `${OUT}/failure-${i + 1}.png`, fullPage: true });
    } catch { /* ignore */ }
  }
  if (apiFailures.length) console.error(`  API 오류 응답:\n    ${apiFailures.slice(-8).join('\n    ')}`);
  if (refreshLog.length) console.error(`  로그인 연장 요청 순서:\n    ${refreshLog.join('\n    ')}`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
