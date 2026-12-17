'use client';
/**
 * 챌린지 상세 — 데모 v3.0 cce 와 같은 구성:
 * 사진·모집률·참여/남은 기간/최대 보상 · 일정 요약 · 찜 · 부스터 패스 카드 · 스터디룸 카드 · 관련 공고/창업 카드
 * 탭(스토리·합격 기준·일정·참여 후기·운영팀) · 플랜 선택(넓은 화면 오른쪽) · 아래 고정 참여 바(좁은 화면).
 * 참여 후기는 실제 커뮤니티 '합격 후기' 글만 보여준다 (데모의 예시 후기는 쓰지 않음, D-059).
 */
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Brain, ChartColumn, Check, ClipboardCheck, Heart, Minus, SearchX, ShieldCheck, Target, Timer } from 'lucide-react';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { useAuth } from '@/lib/auth';
import { type Offering, recruitState, seats, useMemberState } from '@/lib/challenges';
import { CertPhoto } from '@/components/cert-art';
import { LineIcon, Logo } from '@/components/shell';
import { Button, ButtonLink, CATEGORIES, CHALLENGE_TYPE, Difficulty, Empty, Num, P, PageHead, PlanTag, SectionTitle, Tag, addDays, cx, dateLabel, dotDate, won } from '@/components/demo-ui';
import { ErrorBox, Spinner } from '@/components/ui';

interface Detail extends Offering {
  cert: { id: string; name: string; field: string; qualType: string; challengeType: string; issuer: string; difficulty: number; tagline: string; passRule: string; subjects: string[] };
  policy: { version: string; passPrice: number; rewards: { FREE: number; PREMIUM: number } };
}
interface Pass { id: string; offeringId: string; status: string; expiresAt: string }
interface Post { id: string; title: string; author: string; category: string; createdAt: string }

const GOAL: Record<string, string> = { exam: '시험 합격', edu_exam: '교육 이수 후 시험 합격', completion: '과정 이수 및 자격 발급', score: '목표 점수 달성' };
const TABS = [{ id: 'story', label: '스토리' }, { id: 'schedule', label: '합격 기준·일정' }, { id: 'reviews', label: '참여 후기' }, { id: 'team', label: '운영팀' }] as const;
type TabId = (typeof TABS)[number]['id'];
const IC_CHAT = 'M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.6A8 8 0 1 1 21 12z';
const IC_USERS = 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8';
const IC_BRIEF = 'M3 7h18v13H3zM8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18';
const IC_STORE = 'M3 9l1.6-5h14.8L21 9M4 9v11h16V9M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M10 20v-5h4v5';
const TARGET_DAILY_MIN = 82; // 서버 INDEX_DEFAULTS.targetDailyMin 과 같은 운영값
const QUIZ_SIZE = 20;

function Story({ d }: { d: Detail }) {
  const c = d.cert, weeks = Math.ceil(d.durationDays / 7), w = (s: number) => Math.max(1, Math.round((weeks * s) / 4));
  const road = [
    { w: `1~${w(1)}주`, t: '기초 개념 잡기', d: `${c.subjects.slice(0, 2).join(' · ')} 핵심 개념부터 하루 권장 시간으로 시작해요.` },
    { w: `${w(1) + 1}~${w(2)}주`, t: '과목별 심화', d: `${c.subjects.slice(2).join(' · ') || '나머지 과목'}까지 진도를 맞추고 QUICK TEST로 실력을 확인해요.` },
    { w: `${w(2) + 1}~${w(3)}주`, t: '약점 보완', d: '정답률이 낮은 과목을 AI 학습전략이 우선 배정해요. 과락 위험을 먼저 없애요.' },
    { w: `${w(3) + 1}~${weeks}주`, t: 'CLEAR MODE', d: 'D-7부터 오답복습 40 · 취약과목 30 · 기출 30으로 마지막 정리를 해요.' },
  ];
  const fit = [`처음 ${c.name}에 도전하는데 어디서부터 해야 할지 막막한 분`, '혼자 공부하면 자꾸 미루게 되는 분', c.difficulty >= 4 ? '과락 없이 과목별로 균형 있게 준비하고 싶은 분' : '짧은 기간에 가볍게 첫 자격증을 갖고 싶은 분'];
  const how = [
    { icon: Timer, t: `오늘 권장 ${TARGET_DAILY_MIN}분`, d: '매일 해야 할 공부량과 Mission을 정해드려요.' },
    { icon: ClipboardCheck, t: `QUICK TEST ${QUIZ_SIZE}문항`, d: '정답률·예상점수·과락 위험을 바로 확인해요.' },
    { icon: ChartColumn, t: 'PLIT 도전 지표(추정) 갱신', d: '공부하고 점검할 때마다 다시 계산해요.' },
    { icon: Brain, t: 'AI 학습전략', d: '부족한 시간과 취약과목으로 계획을 다시 짜요.' },
  ];
  return (
    <div>
      <div className="overflow-hidden rounded-2xl bg-night p-6 text-white md:p-8">
        <div className="text-sm font-semibold text-clear">{d.round} · {d.durationDays}일 챌린지</div>
        <p className="mt-3 text-2xl font-bold leading-snug md:text-[28px]">공부만 하세요.<br />{c.name} 합격 관리는 PLIT이 할게요.</p>
        <p className="mt-3 text-sm text-white/65">{c.tagline}</p>
      </div>
      <SectionTitle>이런 분께 추천해요</SectionTitle>
      <ul className="space-y-2">{fit.map((s) => <li key={s} className="flex gap-3 rounded-xl bg-surface p-4 text-[15px]"><Target size={18} className="mt-0.5 shrink-0 text-cobalt" aria-hidden /> {s}</li>)}</ul>
      <SectionTitle>PLIT이 이렇게 관리해요</SectionTitle>
      <div className="grid gap-2 sm:grid-cols-2">
        {how.map(({ icon: I, t, d: dd }) => <div key={t} className="rounded-xl bg-surface p-4"><I size={22} className="text-cobalt" aria-hidden /><div className="mt-3 font-bold">{t}</div><div className="mt-1 text-sm text-ink-soft">{dd}</div></div>)}
      </div>
      <SectionTitle>주차별 로드맵</SectionTitle>
      <ol className="relative space-y-3 pl-7">
        <span className="absolute bottom-4 left-[9px] top-4 w-[2px] bg-ink-line" aria-hidden />
        {road.map((s, i) => (
          <li key={s.t} className="relative rounded-xl bg-surface p-4">
            <span className={cx('absolute -left-7 top-5 h-5 w-5 rounded-full border-4 border-paper', i === 3 ? 'bg-clear' : 'bg-cobalt')} aria-hidden />
            <div className="num text-xs font-bold text-cobalt">{s.w}</div><div className="mt-1 font-bold">{s.t}</div><div className="mt-1 text-sm text-ink-soft">{s.d}</div>
          </li>
        ))}
      </ol>
      <SectionTitle>과목 구성</SectionTitle>
      <div className="flex flex-wrap gap-2">{c.subjects.map((s) => <span key={s} className="rounded-lg bg-surface px-3 py-2 text-sm font-semibold">{s}</span>)}</div>
    </div>
  );
}

function Schedule({ d }: { d: Detail }) {
  const c = d.cert, rw = d.policy.rewards;
  const steps = [
    { t: '모집 마감', d: `${dateLabel(d.recruitEnd)} 23:59` },
    { t: '챌린지 시작', d: dateLabel(addDays(d.recruitEnd, 1)) },
    { t: 'CLEAR MODE', d: `${dateLabel(addDays(d.examDate, -7))} (D-7)` },
    { t: c.challengeType === 'completion' ? '목표 이수일' : '시험일', d: dateLabel(d.examDate) },
    { t: '결과 인증 · 보상', d: '시험 종료 후 제출 → 검토 → 승인 시 지급' },
  ];
  const rows: { label: string; free: string | boolean; premium: string | boolean }[] = [
    { label: '이용 방식', free: '무료 참여', premium: '시험 회차별 1회 구매' },
    { label: '이용금액', free: won(0), premium: `${won(d.policy.passPrice)} (부가세 포함)` },
    { label: '합격 승인 보상', free: P(rw.FREE), premium: P(rw.PREMIUM) },
    { label: '불합격 시', free: '0P', premium: '0P' },
    { label: 'AI 로드맵', free: '기본 제공', premium: '목표별 확장형' },
    { label: '실시간 스터디룸 · 커뮤니티', free: true, premium: true },
    { label: '학습시간 · 진도', free: '기본 기록', premium: '상세 분석' },
    { label: '도전 지표(추정)·학습량 비교', free: '기본 추정·비교', premium: '상세 비교·추세·경쟁 순위' },
    { label: 'WIN / DRAW / LOSE', free: '기본 비교', premium: '확장 비교·분석' },
    { label: '강아지·고양이 캐릭터', free: '기본 육성·진화', premium: '추가 미션·성장 연출' },
    { label: 'QUICK TEST · AI 학습전략 · CLEAR MODE', free: false, premium: true },
  ];
  const V = ({ v }: { v: string | boolean }) => (v === true ? <Check size={18} className="mx-auto text-cobalt" aria-label="제공" /> : v === false ? <Minus size={18} className="mx-auto text-ink-mute" aria-label="미제공" /> : <span>{v}</span>);
  return (
    <div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 rounded-2xl bg-surface p-5 sm:grid-cols-3">
        <div><dt className="text-xs text-ink-mute">챌린지 유형</dt><dd className="mt-1 font-semibold">{CHALLENGE_TYPE[c.challengeType]}</dd></div>
        <div><dt className="text-xs text-ink-mute">목표</dt><dd className="mt-1 font-semibold">{GOAL[c.challengeType]}</dd></div>
        <div><dt className="text-xs text-ink-mute">난이도</dt><dd className="mt-2"><Difficulty level={c.difficulty} /></dd></div>
        <div><dt className="text-xs text-ink-mute">자격 구분</dt><dd className="mt-1 font-semibold">{c.qualType}</dd></div>
        <div className="col-span-2"><dt className="text-xs text-ink-mute">시행기관</dt><dd className="mt-1 font-semibold">{c.issuer}</dd></div>
        <div className="col-span-2 sm:col-span-3"><dt className="text-xs text-ink-mute">{c.challengeType === 'completion' ? '취득 기준' : '합격 기준'}</dt><dd className="mt-1 font-semibold">{c.passRule}</dd></div>
      </dl>
      <p className="mt-2 text-xs text-ink-mute">시험 일정·기준은 시행기관 공고를 반드시 확인하세요.</p>
      <SectionTitle>진행 일정</SectionTitle>
      <ol className="space-y-2">
        {steps.map((s, i) => (
          <li key={s.t} className="flex items-center gap-4 rounded-xl bg-surface p-4">
            <span className="num flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cobalt-tint text-sm font-extrabold text-cobalt">{i + 1}</span>
            <div className="min-w-0"><div className="font-bold">{s.t}</div><div className="text-sm text-ink-soft">{s.d}</div></div>
          </li>
        ))}
      </ol>
      <SectionTitle>플랜 비교</SectionTitle>
      <div className="overflow-x-auto rounded-2xl bg-surface">
        <table className="w-full min-w-[420px] text-sm">
          <thead><tr className="border-b border-ink-line"><th scope="col" className="p-4 text-left font-medium text-ink-mute">항목</th><th scope="col" className="p-4 text-center"><Tag tone="cobalt">플릿런</Tag></th><th scope="col" className="p-4 text-center"><Tag tone="dark">플릿 부스터 패스</Tag></th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.label} className="border-b border-ink-line/60 last:border-0"><th scope="row" className="p-4 text-left font-medium">{r.label}</th><td className="p-4 text-center"><V v={r.free} /></td><td className="p-4 text-center"><V v={r.premium} /></td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

function Reviews({ posts }: { posts: Post[] | null }) {
  if (!posts) return <Spinner />;
  if (!posts.length) return <Empty title="아직 등록된 합격 후기가 없어요" desc="합격 인증을 마친 도전자의 후기가 커뮤니티에 올라오면 여기에 보여요." action={<ButtonLink href="/community" variant="outline">커뮤니티 둘러보기</ButtonLink>} />;
  return (
    <ul className="space-y-2">
      {posts.map((r) => (
        <li key={r.id}><Link href={`/community/${r.id}`} className="block rounded-xl bg-surface p-4 hover:ring-2 hover:ring-ink-line">
          <div className="text-xs text-ink-mute">{r.category} · {r.author}</div><div className="mt-1 font-semibold">{r.title}</div>
        </Link></li>
      ))}
    </ul>
  );
}

function Team() {
  return (
    <div className="rounded-2xl bg-surface p-6">
      <div className="flex items-center gap-4">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-night"><Logo variant="lower" tone="white" height={24} /></span>
        <div><div className="font-bold">PLIT 합격관리팀</div><div className="text-sm text-ink-soft">챌린지 운영 · 학습전략 설계 · 합격 인증 검토</div></div>
      </div>
      <ul className="mt-5 space-y-2 text-sm">
        <li className="flex gap-2"><ShieldCheck size={18} className="shrink-0 text-cobalt" aria-hidden /> 합격 인증은 제출 서류 검토 후 승인되며, 보상은 한 참여 건당 1회 지급돼요.</li>
        <li className="flex gap-2"><ShieldCheck size={18} className="shrink-0 text-cobalt" aria-hidden /> 불합격 시 합격 보상은 0P예요. 플릿 부스터 패스는 시험 회차별로 1회 구매해요.</li>
      </ul>
      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        <ButtonLink href="/community" variant="outline">커뮤니티에 질문하기</ButtonLink>
        <ButtonLink href="/about" prefetch={false} variant="ghost">자주 묻는 질문</ButtonLink>
      </div>
    </div>
  );
}

type PlanId = 'FREE' | 'PREMIUM';
function PlanPicker({ d, selected, onSelect, leftOf, disabled }: { d: Detail; selected: PlanId; onSelect: (p: PlanId) => void; leftOf: (p: PlanId) => number; disabled: boolean }) {
  return (
    <div role="radiogroup" aria-label="플랜 선택" className="space-y-2">
      {(['PREMIUM', 'FREE'] as const).map((p) => {
        const left = leftOf(p), full = left === 0, on = selected === p && !full;
        return (
          <button key={p} type="button" role="radio" aria-checked={on} disabled={full || disabled} onClick={() => onSelect(p)}
            className={cx('w-full rounded-xl border-2 p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-50', on ? 'border-cobalt bg-cobalt-tint/50' : 'border-ink-line bg-surface hover:border-ink-mute')}>
            <div className="flex items-baseline justify-between gap-2"><span className="num text-xl font-extrabold">{p === 'PREMIUM' ? won(d.policy.passPrice) : won(0)}</span><span className="text-xs font-semibold text-ink-mute">{full ? '정원 마감' : `${left}자리 남음`}</span></div>
            <div className="mt-1 flex items-center gap-2"><PlanTag plan={p} /><span className="text-sm font-bold text-gold">합격 시 {P(d.policy.rewards[p])}</span></div>
            <div className="mt-2 text-xs text-ink-soft">{p === 'PREMIUM' ? '스터디룸 + 도전 지표(추정)·학습량 경쟁 순위 · AI 학습전략 · CLEAR MODE · 추가 미션' : '스터디룸 + 기본 AI 로드맵 · 학습 기록 · 기본 도전 지표(추정)'}</div>
            <div className="mt-1 text-[11px] text-ink-mute">{d.round}{p === 'PREMIUM' ? ' · 시험 회차당 1회 구매 · 부가세 포함' : ' · 결제 없이 바로 참여'}</div>
          </button>
        );
      })}
    </div>
  );
}

export default function ChallengeDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { me } = useAuth();
  const { data: d, error, loading, reload } = useApi<Detail>(`/challenges/${id}`);
  const member = useMemberState();
  const certStats = useApi<{ stats: { favorites: number } }>(d ? `/certifications/${d.certId}` : null);
  const jobs = useApi<{ total: number }>(d ? `/jobs?certId=${d.certId}` : null);
  const startup = useApi<{ industry?: string; name?: string }>(d ? `/startup/cert/${d.certId}` : null);
  const reviews = useApi<{ items: Post[] }>(d ? `/community/posts?certId=${d.certId}&category=${encodeURIComponent('합격 후기')}` : null);
  const [pass, setPass] = useState<Pass | null>(null);
  useEffect(() => { if (me) api<Pass[]>('/payments/me/passes').then((ps) => setPass(ps.find((p) => p.offeringId === id && p.status === 'ACTIVE' && new Date(p.expiresAt) > new Date()) ?? null)).catch(() => undefined); }, [me, id]);
  const [plan, setPlan] = useState<PlanId>('PREMIUM');
  const [tab, setTab] = useState<TabId>('story');
  const refs = useRef<Record<TabId, HTMLElement | null>>({ story: null, schedule: null, reviews: null, team: null });
  useEffect(() => {
    const els = Object.values(refs.current).filter(Boolean) as HTMLElement[];
    if (!els.length || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((es) => { const v = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) setTab((v.target as HTMLElement).dataset.tab as TabId); }, { rootMargin: '-140px 0px -55% 0px' });
    els.forEach((e) => io.observe(e)); return () => io.disconnect();
  }, [d]);
  const enr = useMemo(() => member.enrollments.find((e) => e.offering.id === id && e.status !== 'CANCELLED'), [member.enrollments, id]);

  if (loading) return <Spinner />;
  if (error?.status === 404 || (!d && !error)) return <Empty icon={<SearchX size={36} />} title="챌린지를 찾을 수 없어요" desc="모집이 끝났거나 주소가 잘못됐어요." action={<ButtonLink href="/">챌린지 둘러보기</ButtonLink>} />;
  if (error || !d) return <ErrorBox message={error?.message ?? '불러오지 못했어요.'} onRetry={reload} />;

  const c = d.cert, s = seats(d), l = recruitState(d);
  const leftOf = (p: PlanId) => (p === 'FREE' ? s.freeLeft : s.premiumLeft);
  const pick: PlanId = leftOf(plan) === 0 ? (plan === 'PREMIUM' ? 'FREE' : 'PREMIUM') : plan;
  const fav = member.favs.has(c.id);
  const favCount = (certStats.data?.stats.favorites ?? 0);
  const go = (t: TabId) => { setTab(t); refs.current[t]?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const cta = enr
    ? <ButtonLink href={`/dashboard/${enr.id}`} size="lg" variant="dark" className="w-full">이미 참여 중 · 대시보드 보기</ButtonLink>
    : l.closed
      ? <Button size="lg" disabled className="w-full">{l.label}</Button>
      : <Button size="lg" className="w-full" onClick={() => router.push(`/challenges/${d.id}/join?plan=${pick}`)}>{pick === 'PREMIUM' ? '플릿 부스터 패스로 참여하기' : '플릿런으로 참여하기'}</Button>;
  const favBtn = (big: boolean) => (
    <button type="button" onClick={() => member.toggleFav(c.id)} aria-pressed={fav} aria-label={fav ? '찜 해제' : '찜하기'}
      className={cx('flex shrink-0 flex-col items-center justify-center rounded-xl border border-ink-line font-semibold', big ? 'min-h-[54px] w-[72px] bg-surface text-xs' : 'h-[54px] w-[54px] text-[11px]')}>
      <Heart size={big ? 20 : 18} className={fav ? 'fill-risk text-risk' : 'text-ink-soft'} aria-hidden /><span className="num">{favCount}</span>
    </button>
  );

  return (
    <div className="pb-28 lg:pb-0">
      <PageHead title="" back={{ href: '/', label: '챌린지 목록' }} />
      <div className="-mt-6 grid gap-6 lg:grid-cols-[1.25fr_1fr] lg:gap-10">
        <CertPhoto cert={c} big className="aspect-[4/3] w-full rounded-2xl" />
        <div className="flex flex-col">
          <div className="flex flex-wrap items-center gap-1.5 text-sm">
            <Link href="/" className="font-semibold text-ink-soft hover:text-ink">{CATEGORIES.find((x) => x.id === c.field)?.label}</Link>
            <span className="text-ink-mute">·</span><span className="text-ink-mute">{c.qualType}</span>
            {l.tone === 'risk' && <Tag tone="cobalt">{l.label}</Tag>}
          </div>
          <h1 className="mt-2 text-[28px] font-bold leading-tight tracking-tight md:text-4xl">{c.name}</h1>
          <p className="mt-2 text-[15px] text-ink-soft md:text-base">{c.tagline}</p>
          <div className="mt-6">
            {d.status === 'upcoming' ? (
              <div aria-label="오픈 일정">
                <div className="flex items-baseline gap-2">{d.openInDays == null ? <span className="text-[32px] font-extrabold leading-none text-cobalt">오픈 예정</span> : d.openInDays === 0 ? <span className="text-[44px] font-extrabold leading-none text-cobalt">오늘</span> : <Num value={d.openInDays} unit="일" className="text-[44px] text-cobalt" />}<span className="font-semibold text-ink-soft">{d.openInDays === 0 ? '모집 시작' : '후 모집 시작'}</span></div>
                {d.opensAt && <p className="mt-2 text-sm font-semibold text-ink-soft">{dateLabel(d.opensAt)} 0시에 모집이 열려요</p>}
              </div>
            ) : (<>
            <div className="flex items-baseline gap-2"><Num value={s.pct} unit="%" className={cx('text-[44px]', l.closed ? 'text-ink-mute' : 'text-cobalt')} /><span className="font-semibold text-ink-soft">모집</span></div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/10" aria-hidden><div className={cx('h-full', l.closed ? 'bg-ink-mute' : 'bg-cobalt')} style={{ width: `${s.pct}%` }} /></div>
            </>)}
            <dl className="mt-4 grid grid-cols-3 divide-x divide-ink-line text-center">
              <div><dt className="text-xs text-ink-mute">참여</dt><dd className="num mt-1 text-xl font-extrabold">{s.total.toLocaleString()}<span className="font-sans text-sm font-bold">명</span></dd></div>
              <div><dt className="text-xs text-ink-mute">남은 기간</dt><dd className="num mt-1 text-xl font-extrabold">{d.status === 'upcoming' ? '오픈 전' : l.closed ? '종료' : l.d === 0 ? '오늘' : `${l.d}일`}</dd></div>
              <div><dt className="text-xs text-ink-mute">최대 보상</dt><dd className="num mt-1 text-xl font-extrabold text-gold">{P(d.policy.rewards.PREMIUM)}</dd></div>
            </dl>
          </div>
          <dl className="mt-6 space-y-2 border-t border-ink-line pt-5 text-sm">
            {d.status === 'upcoming' && d.opensAt && <div className="flex gap-3"><dt className="w-20 shrink-0 text-ink-mute">모집 시작</dt><dd className="font-semibold text-cobalt">{dateLabel(d.opensAt)} 0시</dd></div>}
            <div className="flex gap-3"><dt className="w-20 shrink-0 text-ink-mute">모집 마감</dt><dd className="font-semibold">{dateLabel(d.recruitEnd)} 23:59</dd></div>
            <div className="flex gap-3"><dt className="w-20 shrink-0 text-ink-mute">{c.challengeType === 'completion' ? '목표 이수일' : '시험일'}</dt><dd className="font-semibold">{dateLabel(d.examDate)}</dd></div>
            <div className="flex gap-3"><dt className="w-20 shrink-0 text-ink-mute">진행</dt><dd className="font-semibold">{d.durationDays}일 · {CHALLENGE_TYPE[c.challengeType]}</dd></div>
            <div className="flex gap-3"><dt className="w-20 shrink-0 text-ink-mute">플랜별 참여</dt><dd className="font-semibold">플릿런 {s.free}명 · 플릿 부스터 패스 {s.premium}명</dd></div>
          </dl>
          <div className="mt-6 hidden gap-2 lg:flex">{favBtn(true)}<div className="flex-1">{cta}</div></div>

          <section className="bp-card bp-mt16" aria-label="플릿 부스터 패스">
            <div className="rf-row rf-between">
              <b className="bp-card-title"><PlanTag plan="PREMIUM" /> · 시험 회차 이용권 보유 시 참여</b>
              <span className={`rf-pill rf-t-${pass ? 'clear' : 'mute'}`}>{pass ? '이용 중' : '미보유'}</span>
            </div>
            <p className="rf-muted rf-mt8">{pass ? `이 회차 이용권 보유 · ${dotDate(pass.expiresAt)}까지 · 추가 결제 없이 바로 참여해요.` : `${d.round} 이용권 ${won(d.policy.passPrice)} (부가세 포함) · 시험 회차당 1회 구매 · 월 자동결제 없음. 플릿런은 0원으로 참여해요.`}</p>
            <div className="rf-row rf-mt12">
              {!pass && <ButtonLink href={`/ai/pass/${d.id}`} prefetch={false} size="sm" variant="dark">플릿 부스터 패스 보기</ButtonLink>}
              <ButtonLink href={`/ai?session=${d.id}`} prefetch={false} size="sm" variant="outline">참여 전 AI 분석 무료로 해보기</ButtonLink>
            </div>
          </section>
          <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-cobalt-tint p-4 sm:flex-row sm:items-center">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cobalt text-white" aria-hidden><LineIcon d={IC_USERS} size={18} /></span>
            <p className="min-w-0 flex-1 text-sm leading-relaxed text-ink"><b className="font-bold text-cobalt">같은 회차 도전자들과 함께! </b>플릿런·플릿 부스터 패스 모두 하나의 스터디룸에서 채팅하고 질문할 수 있어요.</p>
            <ButtonLink href={`/study-room/${d.id}`} size="sm" variant="outline" className="shrink-0"><LineIcon d={IC_CHAT} size={16} />{enr ? '스터디룸 입장' : '스터디룸 미리보기'}</ButtonLink>
          </div>
          <Link href={`/jobs/cert/${c.id}`} className="jb-link-card">
            <span className="jb-link-ic"><LineIcon d={IC_BRIEF} size={20} /></span>
            <span className="rf-grow"><strong>관련 직무 및 채용공고</strong><small>{jobs.data ? `공고 ${jobs.data.total}건` : '관련 직무'}</small></span>
            <span aria-hidden>→</span>
          </Link>
          {startup.data?.industry && (
            <Link href={`/startup?industry=${startup.data.industry}`} className="jb-link-card su-link-card">
              <span className="jb-link-ic"><LineIcon d={IC_STORE} size={20} /></span>
              <span className="rf-grow"><strong>관련 창업 업종 · 창업하기</strong><small>{startup.data.name} · 지원사업·자금·상권·로드맵</small></span>
              <span aria-hidden>›</span>
            </Link>
          )}
        </div>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0">
          <div className="sticky top-[calc(env(safe-area-inset-top,0px)+56px)] z-10 -mx-4 border-b border-ink-line bg-paper/95 px-4 backdrop-blur md:top-[calc(env(safe-area-inset-top,0px)+64px)] md:mx-0 md:px-0">
            <div className="scroll-x flex" role="tablist" aria-label="챌린지 상세 메뉴">
              {TABS.map((t) => (
                <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => go(t.id)} className={cx('relative min-h-[52px] shrink-0 px-4 text-[15px] font-semibold', tab === t.id ? 'text-ink' : 'text-ink-mute')}>
                  {t.label}{t.id === 'reviews' && <span className="num ml-1 text-cobalt">{reviews.data?.items.length ?? 0}</span>}
                  {tab === t.id && <span className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-ink" aria-hidden />}
                </button>
              ))}
            </div>
          </div>
          {TABS.map((t) => (
            <section key={t.id} ref={(el) => { refs.current[t.id] = el; }} data-tab={t.id} aria-label={t.label} className="scroll-mt-[calc(env(safe-area-inset-top,0px)+130px)] border-b border-ink-line py-8 last:border-0">
              {t.id === 'story' && <Story d={d} />}
              {t.id === 'schedule' && <Schedule d={d} />}
              {t.id === 'reviews' && <Reviews posts={reviews.data?.items ?? (reviews.error ? [] : null)} />}
              {t.id === 'team' && <Team />}
            </section>
          ))}
        </div>
        <aside className="hidden lg:block">
          <div className="sticky top-[calc(env(safe-area-inset-top,0px)+88px)]">
            <h2 className="mb-3 font-bold">플랜 선택</h2>
            <PlanPicker d={d} selected={pick} onSelect={setPlan} leftOf={leftOf} disabled={!!enr || l.closed} />
            <div className="mt-3">{cta}</div>
          </div>
        </aside>
      </div>
      <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom,0px))] z-20 border-t border-ink-line bg-surface/95 p-3 backdrop-blur md:bottom-0 lg:hidden">
        <div className="mx-auto flex max-w-lg gap-2">{favBtn(false)}<div className="flex-1">{cta}</div></div>
      </div>
    </div>
  );
}
