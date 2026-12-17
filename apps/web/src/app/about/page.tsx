'use client';
/**
 * 플릿 소개 (데모 v3.0 PlAboutPage). 금액·보상은 /policy/plans 서버 정책값만 쓴다.
 * 데모의 예시 화면(가짜 공고·채팅·상품 목업)은 넣지 않는다 (D-061).
 */
import type { ReactNode } from 'react';
import Link from 'next/link';
import { ButtonLink, cx } from '@/components/demo-ui';
import { Logo } from '@/components/shell';
import { usePlans, rewardOf } from '@/lib/challenges';

const STEPS = [
  { n: '01', short: '꿈·취향으로 자격증 찾기' },
  { n: '02', short: '함께하는 합격 도전' },
  { n: '03', short: 'AI 취업 매칭', isNew: true },
  { n: '04', short: '창업 지원 매칭', isNew: true },
  { n: '05', short: '합격 보상까지' },
  { n: '06', short: '포인트로 누리는 즐거움' },
];

const won = (n: number | null | undefined) => (n == null ? '—' : `${n.toLocaleString('ko-KR')}원`);
const pt = (n: number | null | undefined) => (n == null ? '—' : `${n.toLocaleString('ko-KR')}P`);

function Step({ n, tag, title, body, cta, to, emph, children }: { n: string; tag: string; title: string; body: string; cta: string; to: string; emph?: boolean; children?: ReactNode }) {
  return (
    <section id={`pl-step-${n}`} aria-labelledby={`pl-step-${n}-title`} className={cx('plx-step mt-6 rounded-3xl p-6 md:p-8', emph ? 'bg-night text-white' : 'bg-surface')}>
      <div className={cx('num text-xs font-extrabold', emph ? 'text-clear' : 'text-cobalt')}>STEP {n} · {tag}</div>
      <h2 id={`pl-step-${n}-title`} className="mt-2 text-2xl font-bold leading-snug md:text-3xl">{title}</h2>
      <p className={cx('mt-3 max-w-2xl text-[15px] leading-relaxed', emph ? 'text-white/75' : 'text-ink-soft')}>{body}</p>
      {children}
      <ButtonLink href={to} size="lg" variant={emph ? 'clear' : 'primary'} className="mt-6" prefetch={false}>{cta}</ButtonLink>
    </section>
  );
}

function Numbered({ items, label }: { items: [string, string[]][]; label: string }) {
  return (
    <ol className="mt-5 grid gap-2" aria-label={label}>
      {items.map(([t, xs], i) => (
        <li key={t} className="rounded-2xl bg-paper p-4">
          <div className="flex items-center gap-2">
            <span className="num flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cobalt text-[11px] font-extrabold text-white">{i + 1}</span>
            <span className="text-sm font-bold">{t}</span>
          </div>
          <ul className="mt-2 space-y-1 pl-8 text-[13px] leading-relaxed text-ink-soft">
            {xs.map((x) => <li key={x} className="list-disc">{x}</li>)}
          </ul>
        </li>
      ))}
    </ol>
  );
}

export default function AboutPage() {
  const plans = usePlans();
  const pass = plans?.plans.find((p) => p.plan === 'PREMIUM')?.price ?? null;
  const freeReward = rewardOf(plans, 'FREE'), passReward = rewardOf(plans, 'PREMIUM');
  const go = (n: string) => document.getElementById(`pl-step-${n}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const faq = [
    { q: '플릿 부스터 패스는 월 구독인가요?', a: `아니요. 선택한 자격증의 시험 회차마다 1회 구매하는 이용권이에요(${won(pass)} · 부가세 포함). 월 자동결제가 없고, 결제 시점부터 해당 회차 결과 발표일까지 이용할 수 있어요.${plans ? ` 결제 후 ${plans.refundDays}일 이내에는 이용 정책에 따라 환불을 요청할 수 있어요.` : ''}` },
    { q: '포인트는 어디에 쓰나요?', a: '승인된 합격 보상 포인트는 포인트몰에서 편의점·카페·뷰티·생활·도서 상품으로 교환할 수 있어요. 정식 보상 운영 전에는 가상 포인트로만 동작해요.' },
    { q: 'AI 학습전략은 진짜 AI인가요?', a: '학습전략과 자격증 추천은 규칙 기반 계산을 기본으로 해요. AI 문장 다듬기를 쓰는 경우에도 PLIT에 등록된 자격증·학습 기록만 근거로 하고, 결과를 실제 AI 모델 판단처럼 단정하지 않아요.' },
    { q: 'PLIT 도전 지표는 얼마나 정확한가요?', a: 'PLIT에 기록된 최근 7일 학습시간, 직전 주 대비 추세, QUICK TEST 정답률, 진도율, 남은 기간으로 계산하는 추정 지표예요. 외부 합격률 통계를 쓰지 않으며 실제 합격 확률이 아니에요. 합격·불합격 인증 데이터가 충분히 쌓이면 성능을 평가하고 개선할 예정이에요.' },
  ];

  return (
    <div className="plx-about">
      <section className="rounded-3xl bg-night p-8 text-white md:p-12">
        <Logo variant="upper" tone="white" height={48} />
        <h1 className="plx-about-h1 mt-6 font-bold">
          내 꿈을 찾는 순간부터<br />합격의 보상을 누리는 순간까지,<br /><span className="text-clear">PLIT이 함께합니다.</span>
        </h1>
        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-white/70 md:text-base">
          AI로 나에게 필요한 자격증을 찾고, 같은 목표를 가진 도전자들과 함께 공부하고, 합격의 기쁨을 포인트 혜택으로 누리세요.
        </p>
        <ol className="plx-journey mt-8" aria-label="PLIT 서비스 여정 6단계">
          {STEPS.map((s) => (
            <li key={s.n}>
              <button type="button" onClick={() => go(s.n)} className="plx-journey-btn" aria-label={`STEP ${s.n} ${s.short}로 이동`}>
                <span className="num text-xs font-extrabold text-clear">STEP {s.n}{s.isNew && <span className="plx-new">NEW</span>}</span>
                <span className="text-sm font-bold">{s.short}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>

      <Step n="01" tag="내 자격증 찾기 · AI ROADMAP" title="당신의 꿈과 취향에 맞는 자격증을 찾아드립니다." to="/finder" cta="내 자격증 찾기 ›"
        body="하고 싶은 일이나 꿈을 입력하면 필요한 자격증과 진로 로드맵을 추천해 드립니다. 아직 목표가 정해지지 않았다면 MBTI, 관심사, 전공, 지역 등 나의 성향을 입력해 보세요.">
        <dl className="mt-5 grid gap-2">
          <div className="rounded-2xl border-2 border-mint bg-paper p-4">
            <dt className="flex flex-wrap items-center gap-2 text-sm font-bold">① 꿈으로 찾기<span className="rounded-full bg-mint-tint px-2 py-0.5 text-xs font-bold text-mint">주요 기능</span></dt>
            <dd className="mt-1 text-sm leading-relaxed text-ink-soft">하고 싶은 일 / 희망 직업 입력 → 관련 자격증 및 진로 로드맵</dd>
          </div>
          <div className="rounded-2xl bg-paper p-4">
            <dt className="flex flex-wrap items-center gap-2 text-sm font-bold">② 취향으로 찾기<span className="rounded-full bg-ink/[0.06] px-2 py-0.5 text-xs font-bold text-ink-soft">하위 기능</span></dt>
            <dd className="mt-1 text-sm leading-relaxed text-ink-soft">MBTI·관심사·전공·지역 등 입력 → 추천 자격증 TOP 5와 추천 이유</dd>
            <Link href="/finder?mode=ai" prefetch={false} className="mt-1 inline-flex min-h-[40px] items-center text-sm font-bold text-mint">내 취향으로 자격증 찾기 ›</Link>
          </div>
        </dl>
      </Step>

      <Step n="02" tag="CHALLENGE + STUDY ROOM + CLEAR" title="혼자가 아닌, 함께하는 합격 도전" to="/" cta="함께 도전하기 ›" emph
        body="같은 자격증·같은 시험 회차의 플릿런과 플릿 부스터 패스 도전자는 하나의 공용 스터디룸에서 채팅과 게시판으로 소통해요. CLEAR 관리로 오늘 공부와 PLIT 도전 지표(추정)를 확인하세요.">
        <dl className="mt-5 grid gap-2 sm:grid-cols-2">
          <div className="plx-glass rounded-2xl p-4">
            <dt className="text-sm font-bold">플릿런 · 0원 무료 참여</dt>
            <dd className="mt-1 text-sm leading-relaxed text-white/75">공용 스터디룸 · CLEAR 관리(오늘 공부 · PLIT 도전 지표)</dd>
          </div>
          <div className="plx-glass rounded-2xl p-4">
            <dt className="text-sm font-bold">플릿 부스터 패스 · 시험 회차당 1회 {won(pass)} (부가세 포함)</dt>
            <dd className="mt-1 text-sm leading-relaxed text-white/75">플릿런 전체 + 실력 점검(QUICK TEST) · 취약과목 분석 · AI 학습전략 · CLEAR MODE <span className="text-clear">(플릿 부스터 패스 전용)</span></dd>
          </div>
        </dl>
      </Step>

      <Step n="03" tag="AI 취업 매칭 · PLIT JOB MATCH" title="자격증 취득부터 취업까지!" to="/jobs" cta="취업하기 ›" body="자격증을 취득했다면, 이제 내게 맞는 일자리를 찾아보세요.">
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink-soft">플릿이 내가 취득한 자격증을 분석해 관련 직무와 채용공고를 매칭해 드립니다. 여러 취업사이트를 일일이 검색할 필요 없이, 플릿 안에서 나에게 맞는 공고를 확인하세요.</p>
        <Numbered label="AI 취업 매칭 핵심 기능" items={[
          ['내 자격증 자동 분석', ['플릿에서 취득·인증한 자격증 정보를 활용해요', '보유 자격증과 관련된 직무를 연결해요', '희망 지역과 취업 조건을 매칭에 반영해요']],
          ['맞춤 채용공고 추천', ['정식 연동한 채용정보 제공처의 공고를 검색해요', '기업명·직무·근무지역·채용조건·마감일을 보여줘요', '관련 자격증과 추천 근거를 함께 알려드려요']],
          ['취업 지원 연결', ['관심 채용공고를 저장해요', '원본 채용사이트 공고 페이지로 이동해 지원해요', '지원·취업 결과는 확인된 경우에만 표시해요']],
        ]} />
        <p className="mt-3 text-xs leading-relaxed text-ink-mute">채용정보 제공처 공식 연동 전에는 공고가 표시되지 않을 수 있어요. 로그인·동의 등 이용 조건은 취업하기 탭 정책을 따라요.</p>
      </Step>

      <Step n="04" tag="창업 지원 매칭 · PLIT STARTUP" title="자격증 취득부터 창업까지!" to="/startup" cta="창업하기 ›" body="내 자격증과 관련된 업종으로 창업을 준비해 보세요.">
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink-soft">플릿이 내 자격증과 희망 업종·지역을 바탕으로 정부지원사업, 창업자금·보증, 상권 정보, 개업 준비 파트너를 한곳에 모아 드립니다. 창업 로드맵으로 준비 단계를 차근차근 확인하세요.</p>
        <ul className="su-pl-feat">
          {[
            ['자격증 → 관련 업종', '네일·헤어·피부미용·제과제빵·카페 업종을 안내해요'],
            ['지원사업 통합 검색', '창업 지원 공고를 한 목록으로'],
            ['자금·보증 구분', '지원금·융자·보증을 나누고 관할 기관을 연결'],
            ['상권·창업 파트너', '업종별 상권 정보와 개업 준비 상담'],
          ].map(([t, d]) => <li key={t}><strong>{t}</strong><span>{d}</span></li>)}
        </ul>
        <p className="mt-3 text-xs leading-relaxed text-ink-mute">공식 API 연동 전에는 정보가 표시되지 않을 수 있어요. 자격증 보유가 곧 면허·영업신고·점포 운영 자격을 뜻하지 않아요.</p>
      </Step>

      <Step n="05" tag="CLEAR & REWARD" title="합격의 기쁨에 보상까지!" to="/" cta="챌린지 살펴보기 ›"
        body={`시험에 합격하면 결과를 인증하고, 검토·승인 절차를 거쳐 상품에 따라 포인트 보상을 받아요. 플릿런 ${pt(freeReward)}, 플릿 부스터 패스 ${pt(passReward)}.`} />

      <Step n="06" tag="PLIT POINT MALL" title="합격 포인트로 누리는 즐거움" to="/mall" cta="포인트몰 구경하기 ›"
        body="승인된 합격 보상 포인트를 포인트몰에서 편의점·카페·뷰티·생활·도서 상품으로 교환할 수 있어요." />

      <h2 className="mb-4 mt-12 text-xl font-bold">자주 묻는 질문</h2>
      <div className="space-y-2">
        {faq.map((e) => (
          <details key={e.q} className="group rounded-2xl bg-surface p-5">
            <summary className="flex min-h-[28px] cursor-pointer list-none items-center justify-between font-semibold">
              {e.q} <span className="text-ink-mute transition group-open:rotate-45" aria-hidden>+</span>
            </summary>
            <p className="mt-3 text-[15px] text-ink-soft">{e.a}</p>
          </details>
        ))}
      </div>
      <div className="mt-10 grid gap-2 sm:grid-cols-2">
        <ButtonLink href="/" size="lg">챌린지 둘러보기</ButtonLink>
        <ButtonLink href="/finder" size="lg" variant="outline">내 자격증 찾기</ButtonLink>
      </div>
    </div>
  );
}
