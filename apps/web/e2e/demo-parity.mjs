// 데모 v3.0 ↔ 정식 화면 나란히 캡처 (시각 기준 확인용 — 자동 합격/불합격 판정은 하지 않는다).
// 준비: 정식 웹(:3000)·API(:4000)를 로컬 DB 로 실행 (apps/web/e2e/run.sh 와 같은 방식)
// 사용: node e2e/demo-parity.mjs [키...]   예) node e2e/demo-parity.mjs home challenge
// 결과: $PARITY_OUT(기본 /tmp/plit-parity)/side/<키>-<mob|desk>.png
//  - 데모는 메모리 라우터라 주소창이 바뀌지 않음 → React 내부 navigator 로 이동
//  - 정식 쪽은 비교용 회원(parity@example.com)을 API 로 만들고 같은 회차에 참여시킨다 (로컬 DB 전용)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // 전역 설치본 사용 (다른 E2E 와 같은 방식)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const DEMO_HTML = fs.readFileSync(path.join(ROOT, 'demo/v3.0/index.html'));
const WEB = process.env.WEB_URL ?? 'http://localhost:3000';
const API = process.env.API_URL ?? 'http://localhost:4000/api/v1';
const OUT = process.env.PARITY_OUT ?? '/tmp/plit-parity';
const OFFERING = 'industrial-safety-2027-1';
const EMAIL = 'parity@example.com', PASSWORD = 'Parity1234';

// 정식 화면은 시연 시나리오 버튼이 없으므로 같은 입력을 직접 채운다 (데모 AF_SCENARIOS A · 뷰티 창업형)
async function scenarioA(p) {
  const next = () => p.getByRole('button', { name: '다음', exact: true }).click();
  await p.getByRole('button', { name: 'ENFP', exact: true }).click(); await p.getByRole('button', { name: '사람과 소통하는 일' }).click(); await next();
  await p.getByRole('button', { name: '사람과 소통', exact: true }).click(); await p.getByRole('button', { name: '뷰티·패션', exact: true }).click();
  for (const n of ['사람과 소통 관심도', '뷰티·패션 관심도']) await p.getByRole('group', { name: n }).getByRole('button', { name: '최고' }).click();
  await next(); await p.getByLabel('시·도').selectOption('경기'); await p.getByRole('button', { name: '구직자', exact: true }).click(); await next();
  await p.getByRole('button', { name: /^창업/ }).click(); await next();
  await p.getByRole('button', { name: '주 3~7시간' }).click(); await p.getByRole('button', { name: '6개월' }).click(); await p.getByRole('button', { name: '처음 준비해요' }).click();
  await p.getByRole('button', { name: '추천 TOP 5 보기' }).click(); await p.getByRole('heading', { name: '나에게 맞는 자격증 TOP 5' }).waitFor();
}

// [키, 데모 경로, 정식 경로(:e = 비교 회원 참여 ID), 데스크톱도 캡처, 정식 화면 조작(선택)]
export const PAIRS = [
  ['home', '/', '/', true], ['finder', '/finder', '/finder', true], ['finder-search', '/finder?mode=search&q=전기', '/finder?mode=search&q=전기'], ['finder-ai', '/finder?mode=ai', '/finder?mode=ai'], ['finder-result', '/finder?mode=ai&scenario=A', '/finder?mode=ai', false, scenarioA], ['challenge', `/challenges/${OFFERING}`, `/challenges/${OFFERING}`, true],
  ['join', '/challenges/word-2027-1/join', '/challenges/word-2027-1/join'], ['dashboard', '/dashboard/industrial-demo', '/dashboard/:e', true],
  ['clear', '/clear-management/industrial-demo', '/clear-management/:e'], ['clear-study', '/clear-management/industrial-demo/study', '/clear-management/:e/study'],
  ['clear-test', '/clear-management/industrial-demo/test', '/clear-management/:e/test'], ['clear-analysis', '/clear-management/industrial-demo/analysis', '/clear-management/:e/analysis'],
  ['clear-strategy', '/clear-management/industrial-demo/strategy', '/clear-management/:e/strategy'], ['clear-exam', '/clear-management/industrial-demo/exam-info', '/clear-management/:e/exam-info'],
  ['ai', '/ai', '/ai'], ['ai-pass', `/ai/pass/${OFFERING}`, `/ai/pass/${OFFERING}`], ['study-room', `/study-room/${OFFERING}`, `/study-room/${OFFERING}`],
  ['verify', '/verify/industrial-demo', '/verify/:e'], ['my', '/my', '/my', true], ['my-challenges', '/my-challenges', '/my-challenges'],
  ['my-passes', '/my/passes', '/my/passes'], ['my-points', '/my/points', '/my/points'], ['community', '/community', '/community', true],
  ['mall', '/mall', '/mall'], ['mall-coupons', '/mall/coupons', '/mall/coupons'], ['referral', '/referral', '/referral'], ['open-run', '/open-run', '/open-run'], ['jobs', '/jobs', '/jobs'],
  ['startup', '/startup', '/startup'], ['startup-roadmap', '/startup/roadmap', '/startup/roadmap'], ['about', '/about', '/about'],
];

async function demoGo(page, to) {
  const ok = await page.evaluate((to) => {
    const el = document.querySelector('#root') || document.body.firstElementChild;
    const key = Object.keys(el).find((k) => k.startsWith('__reactContainer') || k.startsWith('__reactFiber'));
    let f = el[key]; if (f && f.current) f = f.current;
    const stack = [f];
    while (stack.length) {
      const n = stack.pop(); if (!n) continue;
      const v = n.memoizedProps && n.memoizedProps.value;
      if (v && v.navigator && typeof v.navigator.push === 'function') { v.navigator.push(to); return true; }
      if (n.child) stack.push(n.child); if (n.sibling) stack.push(n.sibling);
    }
    return false;
  }, to);
  if (!ok) throw new Error('데모 라우터를 찾지 못함');
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.scrollTo(0, 0));
}

async function parityMember() {
  const j = (r) => r.json();
  let login = await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: EMAIL, password: PASSWORD }) }).then(j);
  if (!login.accessToken) {
    login = await fetch(`${API}/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: EMAIL, password: PASSWORD, nickname: '김플릿', consents: ['TERMS', 'PRIVACY', 'AGE_14'] }) }).then(j);
  }
  const auth = { authorization: `Bearer ${login.accessToken}`, 'content-type': 'application/json' };
  const mine = await fetch(`${API}/me/enrollments`, { headers: auth }).then(j);
  let e = (Array.isArray(mine) ? mine : mine.items ?? []).find((x) => (x.offeringId ?? x.offering?.id) === OFFERING);
  if (!e) e = (await fetch(`${API}/challenges/${OFFERING}/join`, { method: 'POST', headers: auth, body: JSON.stringify({ plan: 'FREE' }) }).then(j)).enrollment;
  return e.id;
}

async function sideBySide(browser, a, b, file, label) {
  const p = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  const img = (f) => (f ? `<img src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}">` : '<div class="none">화면 없음</div>');
  await p.setContent(`<style>body{margin:0;font:12px sans-serif;display:flex;gap:16px;padding:8px;background:#fff}div.c{flex:1}img{width:100%;border:1px solid #ddd}.none{padding:40px;color:#c00}</style>
    <div class="c"><b style="color:#c00">DEMO v3.0 · ${label}</b>${img(a)}</div><div class="c"><b style="color:#24f">정식 · ${label}</b>${img(b)}</div>`);
  await p.screenshot({ path: file, fullPage: true }); await p.close();
}

const only = process.argv.slice(2);
const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(DEMO_HTML); }).listen(0);
const DEMO = `http://localhost:${server.address().port}`;
for (const d of ['demo', 'formal', 'side']) fs.mkdirSync(path.join(OUT, d), { recursive: true });
const enrollmentId = await parityMember();
const browser = await chromium.launch();
try {
  for (const [vp, size] of [['mob', { width: 390, height: 844 }], ['desk', { width: 1440, height: 900 }]]) {
    const demo = await browser.newPage({ viewport: size });
    await demo.goto(DEMO + '/', { waitUntil: 'networkidle' });
    const fctx = await browser.newContext({ viewport: size }); const formal = await fctx.newPage();
    await formal.goto(`${WEB}/login`); await formal.fill('#email', EMAIL); await formal.fill('#pw', PASSWORD); await formal.keyboard.press('Enter');
    await formal.waitForTimeout(2500);
    for (const [key, d, f, desk, act] of PAIRS) {
      if (only.length && !only.includes(key)) continue;
      if (vp === 'desk' && !desk) continue;
      const shot = (dir) => path.join(OUT, dir, `${key}-${vp}.png`);
      await demoGo(demo, d); await demo.screenshot({ path: shot('demo'), fullPage: true });
      let formalShot = null;
      const res = await formal.goto(WEB + f.replace(":e", enrollmentId), { waitUntil: "load" }).catch((err) => { console.log(`  이동 실패: ${err.message.split("\n")[0]}`); return null; });
      if (res && res.status() < 400 && act) await formal.waitForTimeout(1500).then(() => act(formal)).catch((err) => console.log(`  조작 실패: ${err.message.split('\n')[0]}`));
      if (res && res.status() < 400) { await formal.waitForTimeout(2500); await formal.screenshot({ path: shot('formal'), fullPage: true }); formalShot = shot('formal'); }
      await sideBySide(browser, shot('demo'), formalShot, shot('side'), `${key} (${vp})`);
      console.log(`${key}-${vp}: ${formalShot ? '정식 있음' : '정식 화면 없음(404)'}`);
    }
  }
} finally { await browser.close(); server.close(); }
console.log(`결과: ${OUT}/side`);
