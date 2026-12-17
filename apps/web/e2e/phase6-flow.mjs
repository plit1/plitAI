// Phase 6 브라우저 E2E: 학습 → 경쟁(집계 중) → 메이트 입양·꾸미기 → 취업(보유 자격증·맞춤 공고·관심) → 창업(추천 업종·프로필·로드맵·자금·파트너) → 관리자 공고/지원사업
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
const newPage = async (opts) => { const p = await (await browser.newContext(opts)).newPage(); p.on('pageerror', (e) => { console.error('PAGE ERROR', e.message); process.exitCode = 1; }); p.on('dialog', (d) => d.accept()); return p; };
try {
  const u = await newPage();
  await u.goto(`${WEB}/signup`); await u.waitForLoadState('networkidle');
  await u.getByLabel('이메일').fill(`p6${stamp}@test.plit`); await u.getByLabel(/비밀번호/).fill('abcd1234'); await u.getByLabel(/닉네임/).fill('네일러');
  await u.getByLabel('전체 동의').check(); await u.getByRole('button', { name: '가입하기' }).click(); await u.waitForURL((x) => x.pathname === '/finder');

  // 1. 네일 챌린지 무료 참여 → 공부 기록 → 같은 회차 비교는 표본 부족으로 '집계 중'
  await joinFree(u, WEB, 'nail-2027-1');
  const enr = u.url().split('/dashboard/')[1].split('?')[0];
  await u.goto(`${WEB}/clear-management/${enr}/study`);
  await u.getByRole('button', { name: '시작', exact: true }).click();
  await u.getByRole('button', { name: '일시정지' }).waitFor();
  sql(`UPDATE "StudySession" SET "resumedAt" = now() - interval '25 minutes' WHERE "enrollmentId"='${enr}' AND status='RUNNING'`);
  await u.getByRole('button', { name: '공부 완료' }).click();
  await u.getByText(/Mission CLEAR! 25분 기록 · \+\d+XP/).waitFor();
  await u.goto(`${WEB}/dashboard/${enr}`);
  await u.getByTestId('comparison').getByText('챌린지 데이터 수집 중').waitFor();
  await u.screenshot({ path: `${OUT}/p6-dashboard.png`, fullPage: true });
  step(1, '공부 25분 → XP 지급, 같은 회차 비교 표본 부족 → 집계 중');

  // 2. 메이트 입양 → 이름 변경 → 종류 변경 → 프리미엄 코스튬 잠금(FREE)
  await u.goto(`${WEB}/my/mate`);
  if (await u.getByTestId('mate-chip').count()) throw new Error('메이트 없는데 헤더 메이트 칩이 보임');
  await u.getByLabel('이름 (선택)').fill('콩이');
  await u.getByRole('radio', { name: /고양이/ }).click();
  await u.getByRole('button', { name: '고양이와 함께하기' }).click();
  await u.getByRole('heading', { name: '콩이' }).waitFor();
  await u.getByText(/^\d[\d,]* XP$/).first().waitFor();
  const xp = Number(sql(`SELECT COALESCE(SUM("deltaXp"),0) FROM "XpLedgerEntry" e JOIN "User" x ON x.id=e."userId" WHERE x.email='p6${stamp}@test.plit'`));
  if (!(xp > 0)) throw new Error('XP 원장 비어 있음');
  await u.getByRole('button', { name: '이름 변경' }).click();
  await u.getByLabel('메이트 이름').fill('콩떡');
  await u.getByRole('button', { name: '저장' }).click();
  await u.getByRole('heading', { name: '콩떡' }).waitFor();
  await u.getByRole('link', { name: /^나의 메이트 콩떡 LV\.\d$/ }).waitFor(); // 헤더 메이트 칩: 입양·이름 변경 즉시 반영
  await u.getByRole('button', { name: '종류 변경 · 강아지로' }).click();
  await u.getByRole('dialog').getByRole('button', { name: '바꾸기' }).click();
  await u.getByRole('button', { name: '종류 변경 · 고양이로' }).waitFor();
  if (!(await u.getByRole('radio', { name: '골드 크라운' }).isDisabled())) throw new Error('FREE 사용자에게 프리미엄 코스튬이 열림');
  await u.getByRole('radio', { name: '스터디 머플러' }).click();
  await u.getByRole('radio', { name: '스터디 머플러', checked: true }).waitFor();
  await u.locator('li[data-done="true"]', { hasText: '첫 공부' }).waitFor();
  await u.screenshot({ path: `${OUT}/p6-mate.png`, fullPage: true });
  await u.goto(`${WEB}/`);
  await u.getByRole('link', { name: /^나의 메이트 콩떡 LV\.\d$/ }).click(); // 다른 화면에서도 헤더 칩 → 메이트 화면
  await u.waitForURL('**/my/mate');
  step(2, `메이트 입양·이름·종류·코스튬 변경, 프리미엄 코스튬 잠금, 배지 '첫 공부', 헤더 메이트 칩 (XP ${xp})`);

  // 3. 취업: 준비 중 자격증 표시 → 전기기사 보유 등록 → 맞춤 공고 → 관심 저장
  await u.goto(`${WEB}/jobs/settings`);
  await u.locator('.jb-certlist li', { hasText: '미용사(네일)' }).getByText('준비 중', { exact: true }).waitFor();
  await u.getByLabel('본인 신고할 자격증').selectOption({ label: '전기기사' });
  await u.locator('form.jb-inline-add').getByRole('button', { name: '추가', exact: true }).click();
  await u.locator('.jb-certlist li', { hasText: '전기기사' }).getByText('본인 신고', { exact: true }).waitFor();
  await u.getByRole('button', { name: '경기', exact: true }).click();
  await u.getByRole('button', { name: '저장하기' }).click();
  await u.getByText('취업 희망정보를 저장했어요.').waitFor();
  await u.goto(`${WEB}/jobs`);
  await u.getByRole('heading', { name: '맞춤 추천을 켜면 내 자격증 기준으로 공고를 골라드려요' }).waitFor(); // 취업 추천 동의 전
  await u.getByRole('button', { name: '취업 추천 기능 동의하고 보기' }).click();
  const rec = u.getByRole('region', { name: '내 자격증 맞춤 공고' });
  await rec.getByTestId('job-card').first().waitFor();
  const recCount = await rec.getByTestId('job-card').count();
  await rec.getByTestId('job-card').first().locator('a.jb-title').click();
  await u.waitForURL('**/jobs/**');
  await u.getByRole('heading', { name: '추천 이유' }).waitFor();
  await u.locator('.jb-reasons li').first().waitFor();
  await u.getByText('시연용 가상 공고예요').waitFor();
  await u.getByRole('button', { name: '관심공고 저장', exact: true }).click();
  await u.getByRole('button', { name: '관심공고 저장됨' }).waitFor();
  await u.goto(`${WEB}/jobs/saved`);
  await u.getByTestId('job-card').first().waitFor();
  await u.goto(`${WEB}/jobs/cert/electric`);
  await u.getByRole('heading', { name: '전기기사 관련 직무 및 채용공고' }).waitFor();
  await u.getByTestId('job-card').first().waitFor();
  step(3, `취업: 보유 자격증 등록 → 맞춤 공고 ${recCount}건 → 상세 맞춤 이유·데모 고지 → 관심 저장, 자격증별 공고`);

  // 3-1. 동의 관리(동의 시각 표시)·알림 설정 저장·내 취업정보 삭제
  await u.goto(`${WEB}/jobs/settings`);
  await u.getByText(/맞춤 공고 계산에만 사용해요\. · 동의 /).waitFor();
  const newAlert = u.getByRole('switch', { name: '내 조건에 맞는 신규 공고 알림' });
  if (await newAlert.isChecked()) throw new Error('신규 공고 알림이 기본으로 켜져 있음');
  await u.locator('label[for="jb-n-new"]').click(); // 서버 저장 후 켜짐 (제어 컴포넌트)
  await u.waitForFunction(() => document.querySelector('#jb-n-new')?.checked === true);
  await u.reload();
  await u.getByRole('switch', { name: '내 조건에 맞는 신규 공고 알림' }).waitFor({ state: 'attached' });
  if (!(await u.getByRole('switch', { name: '내 조건에 맞는 신규 공고 알림' }).isChecked())) throw new Error('알림 설정이 저장되지 않음');
  await u.getByRole('button', { name: '취업정보 삭제' }).click();
  await u.getByText('취업정보를 삭제했어요.').waitFor();
  await u.locator('.jb-certlist li', { hasText: '전기기사' }).waitFor({ state: 'detached' });
  if (await u.getByRole('switch', { name: '취업 추천 기능 이용 동의 (선택)' }).isChecked()) throw new Error('삭제 후에도 동의 상태');
  await u.goto(`${WEB}/jobs/saved`);
  await u.getByText('저장한 관심공고가 없어요').waitFor();
  step('3-1', '취업 동의 관리(동의 시각)·신규 공고 알림 켜기 저장 → 내 취업정보 삭제(본인 신고·관심공고·동의 초기화)');

  // 4. 창업: 네일 자격증 → 추천 업종 네일숍 → 경기 수원 준비 단계 저장 → 맞춤 지원사업 → 로드맵 2단계 → 지역 재단 강조
  await u.goto(`${WEB}/startup`);
  await u.getByText(/자동 추천 · 네일숍 —/).waitFor();
  await u.getByRole('button', { name: '네일', exact: true, pressed: true }).waitFor();
  await u.locator('#su-home-sido').selectOption('경기');
  if ((await u.locator('#su-home-sgg option').count()) !== 32) throw new Error('경기 시·군·구 목록 31개 아님');
  await u.locator('#su-home-sgg').selectOption('수원시');
  await u.getByRole('radio', { name: '준비', exact: true }).click();
  await u.getByRole('button', { name: '저장하기' }).click();
  await u.getByText('창업 희망정보를 저장했어요. 추천이 새 조건으로 바뀌었어요.').waitFor();
  await u.getByText('경기신보').waitFor();
  await u.getByTestId('program-card').first().waitFor();
  await u.screenshot({ path: `${OUT}/p6-startup.png`, fullPage: true });
  await u.goto(`${WEB}/startup/roadmap`);
  await u.getByText('네일숍 확인할 항목 (예시)').waitFor();
  await u.getByLabel(/목표 업종·지역 설정/).check();
  await u.getByTestId('roadmap-progress').getByText(/1\/6 단계 완료/).waitFor();
  await u.getByLabel(/^2\./).check();
  await u.getByTestId('roadmap-progress').getByText(/2\/6 단계 완료/).waitFor();
  const saved = sql(`SELECT roadmap::text FROM "StartupProfile" p JOIN "User" x ON x.id=p."userId" WHERE x.email='p6${stamp}@test.plit'`);
  if (!saved.includes('"goal": true')) throw new Error('로드맵 DB 미저장: ' + saved);
  await u.goto(`${WEB}/startup/programs`);
  await u.getByTestId('program-card').first().getByRole('link', { name: '상세보기' }).click();
  await u.waitForURL(/\/startup\/programs\/[^/?]+$/);
  await u.getByRole('button', { name: '관심 공고 저장' }).click();
  await u.getByRole('button', { name: '관심 공고 저장됨' }).waitFor();
  await u.goto(`${WEB}/startup/funds`);
  await u.getByTestId('sinbo-card').getByText('경기신용보증재단').waitFor();
  await u.getByTestId('sinbo-card').getByText('· 내 지역').waitFor();
  await u.goto(`${WEB}/startup/partners`);
  await u.getByRole('note').filter({ hasText: '모의 접수' }).getByText('예시', { exact: true }).first().waitFor();
  await u.getByRole('button', { name: '동네광고랩 상담 신청' }).click();
  const dlg = u.getByRole('dialog', { name: '상담 신청' });
  await dlg.getByLabel('예정 창업 시기').selectOption('3개월 이내');
  await dlg.getByLabel('연락 받을 수단').selectOption('앱 알림');
  if (!(await dlg.getByRole('button', { name: '동의하고 상담 신청' }).isDisabled())) throw new Error('동의 전 상담 신청 가능');
  if ((await dlg.getByLabel('창업 예정 지역').inputValue()) !== '경기 수원시') throw new Error('창업 지역 자동 입력 안 됨');
  await dlg.getByLabel('남길 말 (선택)').fill('010-1234-5678 로 연락 주세요');
  await dlg.getByLabel(/위 업체에 개인정보를 제공하는 데 동의해요/).check();
  await dlg.getByRole('button', { name: '동의하고 상담 신청' }).click();
  await dlg.getByText('개인 연락처는 올릴 수 없어요').waitFor();
  await dlg.getByLabel('남길 말 (선택)').fill('개업 전 SNS 세팅이 궁금해요');
  await dlg.getByRole('button', { name: '동의하고 상담 신청' }).click();
  await u.getByText('상담 신청을 접수했어요.').waitFor();
  await u.getByTestId('my-inquiries').getByText('동네광고랩 · ').waitFor();
  await u.getByTestId('my-inquiries').getByText('접수 완료').waitFor();
  if (sql(`SELECT count(*) FROM "StartupInquiry" WHERE "deliveredAt" IS NOT NULL`) !== '0') throw new Error('외부 전송 기록 발생');
  step(4, '창업: 추천 업종(네일숍) → 시·군·구 목록 선택·저장 → 맞춤 지원사업 → 로드맵 2/6 DB 저장 → 관심 사업 → 지역 재단 강조 → 파트너 상담 신청(동의·연락처 차단·모의 접수)');

  // 5. 관리자: 지원사업 등록(원문 https) → 사용자 목록 노출 → 숨김, 취업 공고·공급자 상태
  const a = await newPage();
  await adminWithMfa(a, WEB);
  await a.goto(`${WEB}/admin/startup`);
  await a.getByText('K-Startup 사업공고 (공공데이터포털)').waitFor();
  await a.getByLabel('사업명').fill(`E2E 운영 지원사업 ${stamp}`);
  await a.getByLabel('기관').fill('테스트 재단');
  await a.getByLabel('원문 공고 링크 (https 필수)').fill('http://insecure.example');
  await a.getByLabel('신청 자격').fill('예비창업자'); await a.getByLabel('요약').fill('E2E 요약');
  await a.getByRole('button', { name: '등록', exact: true }).click();
  await a.getByText('원문 공고 링크(https)를 입력해주세요.').waitFor();
  await a.getByLabel('원문 공고 링크 (https 필수)').fill('https://example.com/program');
  await a.getByRole('button', { name: '등록', exact: true }).click();
  await a.getByText('지원사업을 등록했어요.').waitFor();
  const pid = sql(`SELECT id FROM "StartupProgram" WHERE title='E2E 운영 지원사업 ${stamp}'`);
  await u.goto(`${WEB}/startup/programs/${pid}`);
  await u.getByRole('link', { name: '공식 공고 원문 보기' }).waitFor();
  await a.getByRole('row', { name: new RegExp(`E2E 운영 지원사업 ${stamp}`) }).getByRole('button', { name: '숨김' }).click();
  await a.getByText('상태를 바꿨어요.').waitFor();
  await u.reload();
  await u.getByRole('alert').filter({ hasText: '지원사업' }).waitFor();
  const audits = sql(`SELECT count(*) FROM "AdminAuditLog" WHERE action IN ('PROGRAM_CREATE','PROGRAM_STATUS')`);
  if (audits !== '2') throw new Error('감사 로그 누락: ' + audits);
  // 재단 공지: 금리 입력 시 출처·기준일 필수 → 등록 → 사용자 자금 화면 표시 / 상담 신청 상태 변경 → 사용자 내역·알림
  await a.getByRole('region', { name: '재단 공지 (금리·한도)' }).locator('select').first().selectOption('경기');
  await a.getByLabel('안내 제목').fill(`E2E 특례보증 안내 ${stamp}`);
  await a.getByLabel('재단 공지 원문 (https)').fill('https://www.gcgf.or.kr/');
  await a.getByLabel('금리 (선택)').fill('연 3.5% 내외');
  await a.getByRole('button', { name: '공지 등록' }).click();
  await a.getByText('금리·한도를 입력하려면 출처·기준일을 함께 입력해 주세요.').waitFor();
  await a.getByLabel('출처·기준일 (금리·한도 입력 시 필수)').fill('경기신보 2026-12-01 공고');
  await a.getByRole('button', { name: '공지 등록' }).click();
  await a.getByText('재단 공지를 등록했어요.').waitFor();
  await a.getByRole('row', { name: /동네광고랩/ }).getByRole('button', { name: /업체 확인 대기/ }).click();
  await a.getByRole('row', { name: /동네광고랩/ }).getByText('업체 확인 대기', { exact: true }).waitFor();
  await u.goto(`${WEB}/startup/funds`);
  await u.getByTestId('fund-notices').getByText(`E2E 특례보증 안내 ${stamp}`).waitFor();
  await u.getByTestId('fund-notices').getByText('연 3.5% 내외 (출처·기준일 경기신보 2026-12-01 공고)').waitFor();
  await u.goto(`${WEB}/startup/partners`);
  await u.getByTestId('my-inquiries').getByText('업체 확인 대기').waitFor();
  if (sql(`SELECT count(*) FROM "Notification" WHERE type='STARTUP_INQUIRY'`) !== '1') throw new Error('상담 상태 알림 누락');
  step('5-1', '관리자 재단 공지(출처·기준일 필수) 등록 → 사용자 자금 화면 표시, 상담 신청 상태 변경 → 사용자 내역·인앱 알림');
  await a.goto(`${WEB}/admin/jobs`);
  await a.getByText('고용24 OPEN-API').waitFor();
  await a.getByText('NOT_CONFIGURED').first().waitFor();
  await a.screenshot({ path: `${OUT}/p6-admin-jobs.png`, fullPage: true });
  step(5, '관리자: 지원사업 http 거부 → https 등록 → 사용자 노출 → 숨김(404) · 감사 로그 2건, 고용24 미설정 표시');

  // 6. 모바일 레이아웃
  const m = await newPage({ ...devices['iPhone 13'] });
  await m.goto(`${WEB}/jobs`);
  await m.getByText('로그인하면 내 자격증 기준으로 공고를 골라드려요').waitFor();
  await m.getByRole('tab', { name: '신입·주니어' }).click();
  await m.getByTestId('job-card').first().waitFor();
  const overflow = await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (overflow) throw new Error('모바일 가로 스크롤 발생');
  await m.screenshot({ path: `${OUT}/p6-mobile-jobs.png`, fullPage: true });
  step(6, '모바일(iPhone 13) 취업 목록 — 가로 스크롤 없음');
  console.log('PHASE 6 E2E PASSED');
} catch (e) {
  console.error('FAILED:', e.message); process.exitCode = 1;
} finally { await browser.close(); }
