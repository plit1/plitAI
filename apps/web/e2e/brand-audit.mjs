// 브랜드 색 점검 (D-070): 주요 화면을 데스크톱·모바일로 캡처하고, 브랜드 두 계열(Luminous Blue·Aqua Splash) 밖의 유채색을 찾아 보고한다.
//  - 실행: apps/web/e2e/run.sh brand-audit   (캡처는 SHOTS 폴더, 저장소에 넣지 않음)
//  - 상태색(위험 빨강·포인트 금색 등)은 목록에 나오므로 사람이 보고 판단한다. 실패 조건: 페이지 오류·가로 넘침
import { createRequire } from 'module';
import { mkdirSync } from 'fs';
import { joinFree } from './lib.mjs';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const WEB = process.env.WEB || 'http://localhost:3000';
const OUT = process.env.SHOTS || 'e2e/screenshots/brand';
const ROOM = 'industrial-safety-2027-1';
mkdirSync(OUT, { recursive: true });
const PAGES = ['/', '/finder', `/challenges/${ROOM}`, 'DASHBOARD', '/my-challenges', '/my', '/my/passes', '/my/points', '/community', `/study-room/${ROOM}`, '/mall', '/invite', '/open-run', '/notifications', '/jobs', '/startup', '/startup/funds', '/about', '/ai', '/login', '/signup'];

const browser = await chromium.launch();
const stamp = Date.now();
const findings = new Map();
let failed = false;

async function audit(ctxOpts, label) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { console.error(`PAGE ERROR ${label} ${page.url()}: ${e.message}`); failed = true; });
  await page.goto(`${WEB}/signup`); await page.waitForLoadState('networkidle');
  await page.getByLabel('이메일').fill(`brand${label}${stamp}@test.plit`); await page.getByLabel(/비밀번호/).fill('abcd1234'); await page.getByLabel(/닉네임/).fill(`색점검${label}`.slice(0, 10));
  await page.getByLabel('전체 동의').check(); await page.getByRole('button', { name: '가입하기' }).click(); await page.waitForURL((u) => u.pathname === '/finder');
  await joinFree(page, WEB, ROOM);
  const dash = new URL(page.url()).pathname; // 대시보드 주소는 참여 기록 ID
  for (const p0 of PAGES) {
    const path = p0 === 'DASHBOARD' ? dash : p0;
    await page.goto(`${WEB}${path}`); await page.waitForLoadState('networkidle'); await page.waitForTimeout(300);
    const name = path === '/' ? 'home' : p0 === 'DASHBOARD' ? 'dashboard' : path.slice(1).replace(/\//g, '_');
    await page.screenshot({ path: `${OUT}/${label}-${name}.png`, fullPage: true });
    const res = await page.evaluate(() => {
      const hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, s, l]; };
      const out = {};
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
        const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
        for (const prop of ['color', 'backgroundColor', 'borderTopColor']) {
          if (prop === 'borderTopColor' && parseFloat(cs.borderTopWidth) === 0) continue;
          if (prop === 'color' && !el.childNodes.length) continue;
          const m = cs[prop].match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/); if (!m || (m[4] !== undefined && +m[4] < 0.15)) continue;
          const [h, s, l] = hsl(+m[1], +m[2], +m[3]);
          if (s < 0.3 || l < 0.12 || l > 0.94) continue; // 무채색·아주 어둡거나 밝은 색 제외
          if (h >= 170 && h <= 250) continue; // 브랜드 아쿠아(약 182°)~블루(약 233°) 계열
          const key = `${prop}:${cs[prop]}`;
          out[key] ??= { n: 0, samples: [] };
          out[key].n += 1;
          const sm = (el.getAttribute('aria-label') || el.textContent || el.className || el.tagName).toString().trim().slice(0, 30);
          if (out[key].samples.length < 8 && !out[key].samples.includes(sm)) out[key].samples.push(sm);
        }
      }
      const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
      return { out, overflow };
    });
    if (res.overflow) { console.error(`가로 넘침 ${label} ${path}`); failed = true; }
    for (const [k, v] of Object.entries(res.out)) {
      const f = findings.get(k) ?? { n: 0, pages: new Set(), samples: new Set() };
      f.n += v.n; f.pages.add(path); v.samples.forEach((x) => f.samples.add(x)); findings.set(k, f);
    }
  }
  await ctx.close();
}

try {
  await audit({ viewport: { width: 1280, height: 900 } }, 'desktop');
  await audit({ ...devices['iPhone 13'] }, 'mobile');
  const rows = [...findings.entries()].sort((a, b) => b[1].n - a[1].n);
  console.log(`브랜드 계열 밖 유채색 ${rows.length}종 (화면 ${PAGES.length}개 × 2)`);
  for (const [k, v] of rows) console.log(`- ${k} ×${v.n} · ${[...v.pages].slice(0, 4).join(' ')}${v.pages.size > 4 ? ' …' : ''} \n    예: ${[...v.samples].slice(0, 25).join(' | ')}`);
  console.log(`캡처: ${OUT}`);
} catch (e) { console.error('BRAND AUDIT FAILED:', e.message); failed = true; }
await browser.close();
process.exit(failed ? 1 : 0);
