// Phase 4 브라우저 E2E: QUICK TEST · AI 학습전략/코칭(키 없음 → 기본 코칭) · 권한 · 스터디룸 실시간 채팅 · 커뮤니티 · 신고 처리
import { createRequire } from 'module';
import { mkdirSync } from 'fs';
import { adminWithMfa, joinFree, startPassPurchase } from './lib.mjs';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const WEB = process.env.WEB || 'http://localhost:3000';
const OUT = process.env.SHOTS || 'e2e/screenshots';
const ROOM = 'industrial-safety-2027-1';
mkdirSync(OUT, { recursive: true });
const step = (n, m) => console.log(`✓ [${n}] ${m}`);
const postUrlOf = (href) => new URL(href, WEB).toString();
const stamp = Date.now();

const browser = await chromium.launch();
const pages = [];
const newPage = async (opts) => { const p = await (await browser.newContext(opts)).newPage(); pages.push(p); p.on('pageerror', (e) => { console.error('PAGE ERROR', e.message); process.exitCode = 1; }); p.on('dialog', (d) => d.accept(p.__answer ?? undefined)); return p; };
async function signup(page, email, nick) {
  await page.goto(`${WEB}/signup`); await page.waitForLoadState('networkidle');
  await page.getByLabel('이메일').fill(email); await page.getByLabel(/비밀번호/).fill('abcd1234'); await page.getByLabel(/닉네임/).fill(nick);
  await page.getByLabel('전체 동의').check(); await page.getByRole('button', { name: '가입하기' }).click(); await page.waitForURL((u) => u.pathname === '/finder');
}
try {
  // 1. A: 부스터 패스 결제 → 대시보드
  const a = await newPage();
  await signup(a, `p4a${stamp}@test.plit`, '부스터A');
  await a.goto(`${WEB}/challenges/${ROOM}`);
  await startPassPurchase(a);
  await a.getByRole('button', { name: /테스트 결제$/ }).click();
  await a.waitForURL('**/dashboard/**');
  const enrA = a.url().split('/dashboard/')[1].split('?')[0];
  step(1, '회원 A 부스터 패스 결제 → 대시보드');

  // 2. QUICK TEST (예시 문항 고지 → 20문항 응답 → 채점)
  await a.getByRole('link', { name: 'CLEAR 관리 보기' }).click();
  await a.getByRole('link', { name: /QUICK TEST 시작/ }).click();
  await a.getByText('공식 기출 문제가 아닌 예시 문항이에요.').waitFor();
  const n = await a.getByRole('navigation', { name: '문항 바로가기' }).getByRole('button').count();
  for (let i = 0; i < n; i++) {
    await a.getByRole('radio').first().click();
    if (i < n - 1) await a.getByRole('button', { name: '다음 문항' }).click();
  }
  await a.getByRole('button', { name: '시험 제출', exact: true }).first().click();
  await a.getByRole('region', { name: '채점 결과' }).waitFor();
  const acc = await a.getByRole('region', { name: '채점 결과' }).locator('p').first().innerText();
  await a.screenshot({ path: `${OUT}/p4-quiz.png`, fullPage: true });
  step(2, `QUICK TEST ${n}문항 서버 채점 → ${acc.split('\n')[0]}`);

  // 3. AI 학습전략 적용 + 코칭(키 없음 → 기본 코칭)
  await a.goto(`${WEB}/strategy/${enrA}`);
  await a.getByRole('button', { name: '새 계획 적용' }).click();
  await a.getByText('AI 학습계획을 오늘 미션에 반영했어요.').waitFor();
  await a.getByRole('button', { name: '적용됨', exact: true }).waitFor();
  await a.getByRole('button', { name: '코칭 받기' }).click();
  await a.getByText('기본 코칭', { exact: true }).waitFor();
  await a.getByText(/오늘은 \d+분을 목표로 해봐요/).waitFor();
  await a.screenshot({ path: `${OUT}/p4-strategy.png`, fullPage: true });
  step(3, '학습전략 적용 → 코칭 (API 키 없음 → 규칙 기반 기본 코칭으로 폴백)');

  // 4. B: 플릿런 참여 → 프리미엄 기능 서버 차단
  const b = await newPage();
  await signup(b, `p4b${stamp}@test.plit`, '런B');
  await joinFree(b, WEB, ROOM);
  const enrB = b.url().split('/dashboard/')[1].split('?')[0];
  await b.goto(`${WEB}/quiz/${enrB}`);
  await b.getByText('플릿 부스터 패스 전용 기능이에요.').waitFor();
  await b.goto(`${WEB}/strategy/${enrB}`);
  await b.getByText('플릿 부스터 패스 전용 기능이에요.').waitFor();
  step(4, '플릿런 회원 QUICK TEST·AI 전략 접근 → 서버 403 안내');

  // 5. 스터디룸 실시간 채팅 (A → B 즉시 수신), 연락처 차단
  await a.goto(`${WEB}/study-room/${ROOM}`); await b.goto(`${WEB}/study-room/${ROOM}`);
  await a.getByText('실시간 연결됨').waitFor(); await b.getByText('실시간 연결됨').waitFor();
  await a.getByLabel('메시지').fill('오늘 인간공학 같이 끝내요!');
  await a.getByRole('button', { name: '보내기' }).click();
  await b.getByText('오늘 인간공학 같이 끝내요!').waitFor({ timeout: 5000 });
  await b.getByLabel('메시지').fill('제 카톡 아이디로 연락주세요');
  await b.getByRole('button', { name: '보내기' }).click();
  await b.getByText(/개인 연락처는 올릴 수 없어요/).waitFor();
  await b.screenshot({ path: `${OUT}/p4-study-room.png`, fullPage: true });
  step(5, '스터디룸 실시간 전달(A→B) + 연락처 메시지 서버 차단');

  // 5-1. 전역 스터디룸 채팅 위젯 (데모 SgcGlobalStudyChatWidget): 넓은 화면 사이드바 · 접으면 안 읽음 배지 · 위젯에서 보내기
  await b.setViewportSize({ width: 1366, height: 860 });
  await b.goto(`${WEB}/my`);
  const side = b.getByRole('complementary', { name: '스터디룸 채팅 사이드바' });
  await side.getByText('오늘 인간공학 같이 끝내요!').waitFor();
  await side.getByRole('button', { name: '채팅 사이드바 접기' }).click();
  await b.getByRole('button', { name: '스터디룸 채팅 열기', exact: true }).waitFor();
  await a.waitForTimeout(2100); // 서버 채팅 속도 제한(2초 간격)
  await a.getByLabel('메시지').fill('위젯 배지 확인용 메시지');
  await a.getByRole('button', { name: '보내기' }).click();
  await a.getByText('위젯 배지 확인용 메시지').waitFor();
  await b.getByRole('button', { name: '스터디룸 채팅 열기 · 안 읽은 메시지 1개' }).click();
  await side.getByText('위젯 배지 확인용 메시지').waitFor();
  await side.getByRole('textbox', { name: '스터디룸 메시지' }).fill('위젯에서 답장해요');
  await side.getByRole('textbox', { name: '스터디룸 메시지' }).press('Enter');
  await a.getByText('위젯에서 답장해요').waitFor({ timeout: 5000 });
  if (await a.locator('[data-sgc-root]').count()) throw new Error('전용 스터디룸 화면에서 위젯이 겹쳐 보임');
  step('5-1', '전역 채팅 위젯: 사이드바 수신·접기 → 안 읽음 배지 1 → 열어서 읽음 → 위젯에서 보내기 → 스터디룸 화면 수신');

  // 5-2. 설정 탭: 성취 공유 동의 켜기 → 새로고침 후에도 유지 → 다시 끄기 (자동 공유 메시지 자체는 API 테스트에서 검증)
  await a.getByRole('tab', { name: '설정' }).click();
  const share = a.getByRole('switch', { name: '성취 공유 동의' });
  await a.waitForFunction(() => !document.querySelector('[aria-label="성취 공유 동의"]')?.hasAttribute('disabled'));
  if ((await share.getAttribute('aria-checked')) !== 'false') throw new Error('성취 공유가 기본으로 켜져 있음');
  await share.click();
  await a.waitForFunction(() => document.querySelector('[aria-label="성취 공유 동의"]')?.getAttribute('aria-checked') === 'true');
  await a.reload();
  await a.getByRole('tab', { name: '설정' }).click();
  await a.waitForFunction(() => document.querySelector('[aria-label="성취 공유 동의"]')?.getAttribute('aria-checked') === 'true');
  await a.getByText('차단한 사용자가 없어요.').waitFor();
  await share.click();
  await a.waitForFunction(() => document.querySelector('[aria-label="성취 공유 동의"]')?.getAttribute('aria-checked') === 'false');
  step('5-2', '스터디룸 설정: 성취 공유 동의(기본 꺼짐) 켜기 → 새로고침 후 유지 → 끄기, 차단 목록 표시');

  // 6. 스터디룸 글: 공개 고지 확인 → 전체 커뮤니티 노출
  await a.getByRole('tab', { name: '게시판' }).click();
  await a.getByRole('button', { name: '글쓰기' }).click();
  await a.getByRole('radio', { name: '자료·팁' }).check({ force: true });
  await a.getByLabel('제목').fill(`인간공학 정리 노트 ${stamp % 1000}`);
  await a.getByLabel('내용').fill('근골격계 부담작업 11가지를 표로 정리했어요.');
  // 첨부: 가짜 PNG(텍스트) 는 서버가 형식 거부, 진짜 PNG·PDF 는 올라감
  const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const fileInput = a.locator('#sr-attach-file');
  await fileInput.setInputFiles({ name: '가짜.png', mimeType: 'image/png', buffer: Buffer.from('<svg onload=alert(1)>') });
  await a.getByText('JPG, PNG, PDF 파일만 올릴 수 있어요').waitFor();
  await fileInput.setInputFiles([{ name: '인간공학 표.png', mimeType: 'image/png', buffer: PNG1 }, { name: '부담작업 요약.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF') }]);
  await a.getByRole('list', { name: '첨부한 파일' }).getByText('부담작업 요약.pdf').waitFor();
  await a.getByRole('list', { name: '첨부한 파일' }).getByText('인간공학 표.png').waitFor();
  step('6-0', '첨부: 가짜 이미지(내용이 SVG) 서버 거부 → PNG·PDF 업로드 목록 표시');
  if (!(await a.getByRole('button', { name: '등록하기' }).isDisabled())) throw new Error('공개 고지 확인 전에 글쓰기가 가능함');
  await a.getByText('플릿 전체 커뮤니티에도 공개됩니다').click();
  await a.getByRole('button', { name: '등록하기' }).click();
  await a.getByRole('link', { name: /인간공학 정리 노트/ }).waitFor();
  await b.goto(`${WEB}/community`);
  await b.getByRole('link', { name: /인간공학 정리 노트/ }).getByText('스터디룸 작성').waitFor();
  step(6, '공개 고지 확인 후 스터디룸 글 → 전체 커뮤니티 노출(스터디룸 작성 표시)');
  await b.getByRole('link', { name: /인간공학 정리 노트/ }).getByLabel('첨부 2개').waitFor();
  await b.getByRole('link', { name: /인간공학 정리 노트/ }).click();
  const img = b.getByRole('img', { name: '인간공학 표.png' });
  await img.waitFor();
  await b.waitForFunction(() => { const i = document.querySelector('img[alt="인간공학 표.png"]'); return i && i.complete && i.naturalWidth > 0; });
  // 헤드리스 Chromium 은 blob 다운로드 이름을 항상 "download" 로 알려줘서, 링크에 넣은 이름을 기록해 확인
  await b.evaluate(() => { const orig = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { window.__dlName = this.download; return orig.call(this); }; });
  const dl = b.waitForEvent('download');
  await b.getByRole('button', { name: /부담작업 요약\.pdf/ }).click();
  const pdfPath = await (await dl).path();
  if (!(await import('fs')).readFileSync(pdfPath).toString('latin1').startsWith('%PDF-')) throw new Error('내려받은 파일이 PDF 가 아님');
  if ((await b.evaluate(() => window.__dlName)) !== '부담작업 요약.pdf') throw new Error('PDF 저장 이름이 다름');
  await b.goto(`${WEB}/study-room/${ROOM}`);
  await b.getByRole('tab', { name: '게시판' }).click();
  await b.getByRole('button', { name: '자료 모아보기' }).click();
  await b.getByTestId('room-files').getByText('부담작업 요약.pdf').waitFor();
  await b.getByTestId('room-files').getByText('인간공학 표.png').waitFor();
  const anon = await newPage();
  await anon.goto(postUrlOf(await b.getByTestId('room-files').getByRole('link', { name: '글 보기' }).first().getAttribute('href')));
  await anon.getByText(/첨부 2개 — 로그인하면 볼 수 있어요/).waitFor();
  if (await anon.getByRole('img', { name: '인간공학 표.png' }).count()) throw new Error('비로그인에게 첨부 사진이 보임');
  await b.goto(`${WEB}/community`);
  step('6-1', '첨부 표시: 목록 클립 2 · 상세 사진 미리보기(인증 fetch) · PDF 한글 이름 내려받기 · 스터디룸 자료 모아보기 · 비로그인은 안내만');

  // 7. 커뮤니티: B 좋아요·댓글, A 가 B 댓글 신고 → 관리자 숨김
  await b.getByRole('link', { name: /인간공학 정리 노트/ }).click();
  await b.getByRole('button', { name: '좋아요 0' }).click();
  await b.getByRole('button', { name: '좋아요 1' }).waitFor();
  await b.getByLabel('댓글 입력').fill('정리 감사합니다! 저도 보고 갈게요');
  await b.getByRole('button', { name: '등록' }).click();
  await b.getByText('정리 감사합니다! 저도 보고 갈게요').waitFor();
  const postUrl = b.url();
  await a.goto(postUrl);
  await a.locator('li', { hasText: '정리 감사합니다' }).getByRole('button', { name: '신고' }).click();
  await a.getByRole('dialog').getByRole('button', { name: '광고·도배' }).click();
  await a.getByRole('dialog').getByRole('button', { name: '신고 접수' }).click();
  await a.getByText('신고가 접수됐어요').waitFor();
  const adm = await newPage();
  await adminWithMfa(adm, WEB);
  await adm.goto(`${WEB}/admin/reports`);
  await adm.locator('li', { hasText: '정리 감사합니다' }).getByRole('button', { name: '숨김' }).click();
  await adm.getByText(/댓글 숨김 · 신고 1건 처리/).waitFor();
  const c = await newPage();
  await c.goto(postUrl);
  await c.getByRole('heading', { name: /인간공학 정리 노트/ }).waitFor();
  if (await c.getByText('정리 감사합니다! 저도 보고 갈게요').count()) throw new Error('숨김 처리된 댓글이 보임');
  step(7, '좋아요·댓글 → 신고 → 관리자(MFA) 숨김 → 다른 사용자 화면에서 사라짐');

  // 8. 관리자 문항·AI 사용량 화면
  await adm.goto(`${WEB}/admin/quiz-items`);
  await adm.getByText('예시 문항').first().waitFor();
  await adm.goto(`${WEB}/admin`);
  await adm.getByText(/AI 코칭 \(최근 30일\)/).waitFor();
  step(8, '관리자 문항 은행(예시 문항 표시)·AI 사용량 화면');

  // 모바일
  const m = await newPage({ ...devices['iPhone 13'] });
  for (const p of ['/community', postUrl.replace(WEB, '')]) {
    await m.goto(WEB + p); await m.waitForLoadState('networkidle');
    if (await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) throw new Error(`모바일 가로 넘침: ${p}`);
  }
  await m.goto(`${WEB}/community`); await m.screenshot({ path: `${OUT}/p4-mobile-community.png`, fullPage: true });
  step('M', '모바일 커뮤니티 목록·상세 가로 넘침 없음');
  console.log('PHASE4 FLOW PASSED');
} catch (e) {
  console.error('PHASE4 FLOW FAILED:', e.message.split('\n')[0]); process.exitCode = 1;
  for (const [i, pg] of pages.entries()) { try { await pg.screenshot({ path: `${OUT}/FAIL4-${i}.png`, fullPage: true }); console.error(`--- page ${i} ${pg.url()}\n` + (await pg.locator('main').innerText()).slice(0, 300)); } catch {} }
} finally { await browser.close(); }
