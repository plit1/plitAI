// Phase 7 브라우저 E2E: 친구 초대(링크→가입→첫 학습→관리자 승인·중복 의심 해제) → 알림 → 포인트몰 교환·쿠폰·관리자 취소 → 광고 피드·신청·유효 DB 승인
import { createRequire } from 'module';
import { execSync } from 'child_process';
import { mkdirSync } from 'fs';
import { adminWithMfa, joinFree, startPassPurchase } from './lib.mjs';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const WEB = process.env.WEB || 'http://localhost:3000';
const OUT = process.env.SHOTS || 'e2e/screenshots';
const PGURL = process.env.PGURL;
const sql = (q) => execSync(`psql "${PGURL}" -tAc "${q.replace(/"/g, '\\"')}"`).toString().trim();
mkdirSync(OUT, { recursive: true });
const step = (n, m) => console.log(`✓ [${n}] ${m}`);
const stamp = Date.now();

const browser = await chromium.launch();
const newPage = async (opts) => { const p = await (await browser.newContext(opts)).newPage(); p.on('pageerror', (e) => { console.error('PAGE ERROR', e.message); process.exitCode = 1; }); p.on('dialog', (d) => d.accept(p.__answers?.shift() ?? p.__answer ?? undefined)); return p; };
async function signup(page, email, nick, url = `${WEB}/signup`) {
  await page.goto(url); await page.waitForLoadState('networkidle');
  await page.getByLabel('이메일').fill(email); await page.getByLabel(/비밀번호/).fill('abcd1234'); await page.getByLabel(/닉네임/).fill(nick);
  await page.getByLabel('전체 동의').check(); await page.getByRole('button', { name: '가입하기' }).click(); await page.waitForURL((u) => u.pathname === '/finder');
}
async function joinAndStudy(page, email) {
  await joinFree(page, WEB, 'industrial-safety-2027-1');
  const enr = page.url().split('/dashboard/')[1].split('?')[0];
  await page.goto(`${WEB}/clear-management/${enr}/study`);
  await page.getByRole('button', { name: '시작', exact: true }).click();
  await page.getByRole('button', { name: '일시정지' }).waitFor();
  sql(`UPDATE "StudySession" SET "resumedAt" = now() - interval '5 minutes' WHERE "enrollmentId"='${enr}' AND status='RUNNING'`);
  await page.getByRole('button', { name: '공부 완료' }).click();
  await page.getByText(/Mission CLEAR!/).first().waitFor();
}
const pointsOf = (email) => Number(sql(`SELECT a.balance FROM "PointAccount" a JOIN "User" u ON u.id=a."userId" WHERE u.email='${email}'`));
try {
  // 1. 추천인 A: 챌린지 참여 → 초대 링크
  const a = await newPage(); const aEmail = `p7a${stamp}@test.plit`;
  await signup(a, aEmail, '초대왕');
  await a.goto(`${WEB}/referral`);
  await a.getByText('챌린지에 참여하면 초대 링크를 만들 수 있어요').waitFor();
  await joinAndStudy(a, aEmail);
  await a.goto(`${WEB}/referral`);
  const link = await a.getByLabel('초대 링크').innerText();
  const code = link.split('/invite/')[1].split('?')[0];
  if (!link.includes('?challengeId=')) throw new Error('초대 링크에 챌린지 연결 없음: ' + link);
  step(1, `추천인: 참여 전 초대 불가 안내 → 참여 후 초대 링크 (${code})`);

  // 2. 친구 B: 초대 랜딩 → 코드 채워진 가입 → 첫 학습
  const b = await newPage(); const bEmail = `p7b${stamp}@test.plit`;
  await b.goto(`${WEB}/invite/${code}`);
  await b.getByText(/초\*+ 님이 PLIT 에 초대했어요/).waitFor();
  await b.getByRole('link', { name: '가입하고 시작하기' }).click();
  await b.waitForURL((u) => u.pathname === '/signup');
  await b.waitForLoadState('networkidle');
  if ((await b.getByLabel('추천 코드 (선택)').inputValue()) !== code) throw new Error('추천 코드 미리 채움 실패');
  await b.getByLabel('이메일').fill(bEmail); await b.getByLabel(/비밀번호/).fill('abcd1234'); await b.getByLabel(/닉네임/).fill('친구비');
  await b.getByLabel('전체 동의').check(); await b.getByRole('button', { name: '가입하기' }).click(); await b.waitForURL((u) => u.pathname === '/finder');
  if (sql(`SELECT count(*) FROM "ReferralReward" r JOIN "User" u ON u.id=r."refereeId" WHERE u.email='${bEmail}'`) !== '0') throw new Error('가입만으로 보상 생성됨');
  await joinAndStudy(b, bEmail);
  if (sql(`SELECT r.status FROM "ReferralReward" r JOIN "User" u ON u.id=r."refereeId" WHERE u.email='${bEmail}'`) !== 'PENDING') throw new Error('승인 대기 보상 없음');
  await a.goto(`${WEB}/referral`);
  await a.locator('.rf-hist-item .rf-pill', { hasText: '승인 대기' }).waitFor();
  step(2, '친구: 초대 랜딩(마스킹 닉네임) → 코드 자동 입력 가입 → 가입만으론 보상 없음 → 첫 학습 후 승인 대기');

  // 3. 관리자: 같은 PC(같은 IP)라 중복 의심 → 확인 근거 입력 후 승인
  const adm = await newPage();
  await adminWithMfa(adm, WEB);
  await adm.goto(`${WEB}/admin/referral`);
  const row = adm.getByRole('row', { name: /초대왕/ });
  await row.getByText('중복 의심').waitFor();
  adm.__answer = 'E2E 테스트 환경 — 같은 PC 확인';
  await row.getByRole('button', { name: '확인 후 승인' }).click();
  await adm.getByText('처리했어요.').waitFor();
  if (pointsOf(aEmail) !== 4500) throw new Error('추천인 포인트 불일치: ' + pointsOf(aEmail));
  step(3, '관리자: 중복 의심 표시 → 근거 입력 후 승인 → 추천인 3,500P + 1,000P = 4,500P');

  // 4. 알림: 종 아이콘 미읽음 → 알림센터 → 눌러서 이동·읽음
  await a.goto(`${WEB}/my`);
  await a.getByTestId('unread-count').waitFor();
  await a.getByRole('link', { name: /알림 \d+개 읽지 않음/ }).click();
  await a.getByText('친구 초대 보상 1,000P가 적립됐어요').click();
  await a.waitForURL((u) => u.pathname === '/referral');
  await a.locator('.rf-hist-item', { hasText: '보상 완료' }).getByText('+1,000P').waitFor();
  await a.screenshot({ path: `${OUT}/p7-referral.png`, fullPage: true });
  step(4, '알림: 미읽음 표시 → 알림 눌러 초대 화면 이동 → 보상 지급 표시');

  // 5. 포인트몰: 부족 표시 → (관리자 조정으로 재현) 교환 → 테스트 쿠폰 → 내 쿠폰
  await a.goto(`${WEB}/mall`);
  await a.getByText('테스트 쿠폰이 발급되며 실제 매장에서 사용할 수 없어요').waitFor();
  const cafe = a.getByTestId('product').filter({ hasText: '아메리카노 + 쿠키 세트' });
  await cafe.getByRole('button', { name: /500P 부족/ }).waitFor();
  const uid = sql(`SELECT id FROM "User" WHERE email='${aEmail}'`);
  sql(`WITH acc AS (UPDATE "PointAccount" SET balance = balance + 10000, version = version + 1 WHERE "userId"='${uid}' RETURNING balance) INSERT INTO "PointLedgerEntry" (id,"userId",type,amount,"balanceAfter",reason,"dedupeKey","isVirtual","createdAt") SELECT 'e2e-adj-${stamp}','${uid}','ADJUST',10000,balance,'E2E 테스트 조정','e2e-adj:${stamp}',true,now() FROM acc`);
  await a.reload();
  await cafe.getByRole('button', { name: '교환하기' }).click();
  await a.getByRole('dialog').getByText('교환 후 잔액').waitFor();
  await a.getByRole('button', { name: '5,000P 교환하기' }).click();
  const coupon = await a.getByTestId('coupon-code').innerText();
  if (!/^TEST-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(coupon)) throw new Error('쿠폰 형식: ' + coupon);
  await a.screenshot({ path: `${OUT}/p7-mall.png` });
  if (pointsOf(aEmail) !== 9500) throw new Error('교환 후 잔액 불일치: ' + pointsOf(aEmail));
  await a.getByRole('link', { name: '내 쿠폰 보기' }).click();
  await a.getByRole('button', { name: '코드 보기' }).click();
  await a.getByText(coupon).waitFor();
  step(5, `포인트몰: 부족 표시 → 교환 → 테스트 쿠폰 ${coupon.slice(0, 9)}… (14,500→9,500P) → 내 쿠폰 코드 보기`);

  // 6. 관리자 취소 → 포인트 복구
  await adm.goto(`${WEB}/admin/mall`);
  adm.__answer = 'E2E 고객 요청';
  await adm.getByRole('row', { name: /아메리카노/ }).getByRole('button', { name: '취소' }).click();
  await adm.getByText('교환을 취소했어요.').waitFor();
  if (pointsOf(aEmail) !== 14500) throw new Error('취소 후 잔액 불일치: ' + pointsOf(aEmail));
  await a.goto(`${WEB}/mall/coupons`);
  await a.getByText('취소 · 포인트 복구').waitFor();
  step(6, '관리자 교환 취소(사유) → 5,000P 복구 → 내 쿠폰에 취소 표시');

  // 7. 광고: 홈 전체 챌린지 목록 N장마다 광고 → 노출·클릭 → 상담 신청(연락처 없음) → 관리자 유효 승인 → 매출
  await b.goto(`${WEB}/`);
  const ad = b.getByTestId('ad-card').first();
  await ad.scrollIntoViewIfNeeded();
  await b.waitForTimeout(800);
  const every = (await (await fetch('http://localhost:4000/api/v1/ads/feed')).json()).every;
  const idx = await b.locator('section[aria-labelledby="all-title"] .grid > *').evaluateAll((els) => els.findIndex((e) => e.matches('[data-testid="ad-card"]')));
  if (idx !== every) throw new Error(`첫 광고 위치가 ${every}장 뒤가 아님: ` + idx);
  await ad.click();
  await b.waitForURL('**/ads/**');
  await b.getByRole('note').getByText('예시 광고예요').waitFor();
  await b.getByText('이 광고는 연락처를 받지 않아요.').first().waitFor();
  await b.getByTestId('ad-cta').click();
  await b.getByLabel('상담 주제').selectOption({ index: 1 });
  await b.getByLabel(/개인정보 수집·이용에 동의/).check();
  await b.getByRole('button', { name: '신청하기' }).click();
  await b.getByText('예시 광고라 실제 상담 연결은 없어요.').waitFor();
  const ev = sql(`SELECT string_agg("eventType", ',' ORDER BY "eventType") FROM (SELECT DISTINCT "eventType" FROM "AdEvent") t`);
  if (!['CLICK', 'FORM_START', 'IMPRESSION', 'SUBMIT'].every((t) => ev.includes(t))) throw new Error('광고 이벤트 누락: ' + ev);
  await adm.goto(`${WEB}/admin/ads`);
  await adm.getByRole('button', { name: '유효 승인' }).first().click();
  await adm.getByText('처리했어요.').waitFor();
  await adm.getByText(/인정 매출 .*30,000원/).waitFor();
  await adm.screenshot({ path: `${OUT}/p7-admin-ads.png`, fullPage: true });
  step(7, `광고: 홈 목록 ${idx}장 뒤 광고 카드 → 노출·클릭·폼시작·신청 이벤트(${ev}) → 예시 광고 고지 → 관리자 유효 승인 → 인정 매출 30,000원`);

  // 7-1. 광고주 월 정산: 지난달 실제(비데모) 광고주 원장 → 초안 → 확정 → 세금계산서 요청(외부 연동 대기) → 승인번호 → 입금
  const lm = sql(`SELECT to_char((date_trunc('month', now() AT TIME ZONE 'Asia/Seoul') - interval '1 month'), 'YYYY-MM')`);
  const ymd = sql(`SELECT to_char(now() AT TIME ZONE 'Asia/Seoul', 'YYYY-MM-DD')`);
  const lmDay = (d) => `((date_trunc('month', now() AT TIME ZONE 'Asia/Seoul') - interval '1 month' + interval '${d} days') AT TIME ZONE 'Asia/Seoul')`;
  sql(`INSERT INTO "AdCampaign" (id, category, "advertiserName", title, description, detail, "ctaText", "cpaPrice", "targetFields", topics, status, "isDemo", "updatedAt") VALUES ('e2e-real', 'ACADEMY', 'E2E광고주', 't', 'd', '{}', 'c', 15005, '{all}', '{t}', 'PAUSED', false, now())`);
  sql(`INSERT INTO "AdRevenueEntry" (id, "leadId", "campaignId", type, amount, "dedupeKey", "createdAt") VALUES ('e2e-r1','l1','e2e-real','CREDIT',15005,'CREDIT:e2e-l1', ${lmDay(10)}), ('e2e-r2','l2','e2e-real','CREDIT',15005,'CREDIT:e2e-l2', ${lmDay(11)})`);
  await adm.goto(`${WEB}/admin/settlement`);
  const st = adm.getByRole('region', { name: '광고주 월 정산' });
  if ((await st.getByLabel('정산 월').inputValue()) !== lm) throw new Error('기본 정산 월이 지난달이 아님');
  await st.getByRole('button', { name: '정산 초안 만들기' }).click();
  await st.getByText('정산 초안을 만들었어요.').waitFor();
  const srow = st.getByRole('row', { name: /E2E광고주/ });
  await srow.getByText('30,010원', { exact: true }).waitFor();
  await srow.getByText('3,001원', { exact: true }).waitFor();
  await srow.getByText('33,011원', { exact: true }).waitFor();
  await srow.getByRole('button', { name: 'E2E광고주 1차 확정' }).click();
  await st.getByText('정산을 확정했어요.').waitFor();
  adm.__answers = ['123-45-67892', '(주)E2E광고주'];
  await srow.getByRole('button', { name: 'E2E광고주 1차 세금계산서 요청' }).click();
  await st.getByText('사업자등록번호를 다시 확인해 주세요.').waitFor();
  adm.__answers = ['123-45-67891', '(주)E2E광고주'];
  await srow.getByRole('button', { name: 'E2E광고주 1차 세금계산서 요청' }).click();
  await st.getByText(/세금계산서 발행 요청을 기록했어요/).waitFor();
  await srow.getByText('(주)E2E광고주 · 123-45-67891').waitFor();
  adm.__answers = ['20261205-41000000-0000E2E1', ymd];
  await srow.getByRole('button', { name: 'E2E광고주 1차 승인번호 기록' }).click();
  await st.getByText('승인번호를 기록했어요.').waitFor();
  adm.__answers = [ymd];
  await srow.getByRole('button', { name: 'E2E광고주 1차 입금 확인' }).click();
  await st.getByText('입금 확인을 기록했어요.').waitFor();
  await srow.getByText('승인 20261205-41000000-0000E2E1').waitFor();
  adm.__answers = undefined;
  const st8 = sql(`SELECT status || ':' || "supplyAmount" || ':' || "vatAmount" FROM "AdSettlement" WHERE "advertiserName"='E2E광고주'`);
  if (st8 !== 'PAID:30010:3001') throw new Error('정산 DB 상태 이상: ' + st8);
  const au = sql(`SELECT count(DISTINCT action) FROM "AdminAuditLog" WHERE action IN ('AD_SETTLEMENT_GENERATE','AD_SETTLEMENT_CONFIRM','AD_INVOICE_REQUEST','AD_INVOICE_RECORD','AD_SETTLEMENT_PAID')`);
  if (au !== '5') throw new Error('정산 감사 로그 누락: ' + au);
  step('7-1', '광고주 월 정산: 지난달 원장 → 초안(공급 30,010·부가세 3,001) → 확정 → 사업자번호 검증 → 세금계산서 요청 기록 → 승인번호 → 입금 · 감사 로그 5종');

  // 8. 모바일
  const m = await newPage({ ...devices['iPhone 13'] });
  await m.goto(`${WEB}/mall`);
  await m.getByTestId('product').first().waitFor();
  if (await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) throw new Error('모바일 가로 스크롤');
  await m.screenshot({ path: `${OUT}/p7-mobile-mall.png`, fullPage: true });
  step(8, '모바일(iPhone 13) 포인트몰 — 가로 스크롤 없음');
  console.log('PHASE 7 E2E PASSED');
} catch (e) {
  console.error('FAILED:', e.message); process.exitCode = 1;
} finally { await browser.close(); }
