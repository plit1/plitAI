'use client';
/**
 * 홈 — 데모 v3.0 Pce 와 같은 구성: 오늘 할 일 · 기획전 배너 · 인기 랭킹 · 카테고리 · 마감 임박 · 전체 챌린지(검색·정렬·필터·광고·더보기).
 * 숫자는 모두 서버 값 (D-059). '오픈 예정' 줄은 서버의 오픈 예정 회차(status=upcoming)가 있을 때만 보이고, 알림 신청은 서버에 저장된다 (D-068).
 */
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellRing, ChevronLeft, ChevronRight, LayoutGrid, MessageCircle, Search, SearchX } from 'lucide-react';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { useAuth } from '@/lib/auth';
import { type MyEnrollment, type Offering, recruitState, rewardOf, seats, useMemberState, usePlans } from '@/lib/challenges';
import { ChallengeCard } from '@/components/challenge-card';
import { CertPhoto, FIELD_ART } from '@/components/cert-art';
import { Button, CATEGORIES, Chip, Empty, cx, dLabel } from '@/components/demo-ui';
import { type AdCampaign, FeedAdCard, withAds } from '@/components/ads';
import { ErrorBox, Spinner } from '@/components/ui';

const PAGE = 10;

/** 오늘 할 일 (데모 xce): 합격 승인 전 참여 중 가장 시험이 가까운 챌린지 */
function TodayBar({ enrollments }: { enrollments: MyEnrollment[] }) {
  const e = enrollments
    .filter((x) => x.status === 'ACTIVE' && x.verification?.status !== 'APPROVED' && x.record)
    .sort((a, b) => (a.offering.examDaysLeft <= 0 ? 999 : a.offering.examDaysLeft) - (b.offering.examDaysLeft <= 0 ? 999 : b.offering.examDaysLeft))[0];
  if (!e || !e.record) return null;
  const left = Math.max(0, e.record.recommendedMin - e.record.todayMin);
  return (
    <Link href={`/dashboard/${e.id}`} className="group mb-4 flex min-h-[48px] items-center gap-3 rounded-xl bg-surface px-4 py-2.5">
      <span className="num rounded-md bg-cobalt px-2 py-0.5 text-xs font-bold text-white">{dLabel(e.offering.examDaysLeft)}</span>
      <span className="min-w-0 flex-1 truncate text-sm">
        <span className="font-semibold">오늘 할 일</span>
        <span className="text-ink-soft"> · {e.offering.certName} {left > 0 ? `${left}분 더 공부하면 Mission CLEAR` : '오늘 권장량 달성'}</span>
      </span>
      <span className="hidden shrink-0 text-sm font-semibold text-cobalt group-hover:text-cobalt-deep sm:inline">대시보드 바로가기</span>
      <ChevronRight size={18} className="shrink-0 text-cobalt group-hover:text-cobalt-deep" aria-hidden />
    </Link>
  );
}

/** 배너 톤. 브랜드 적용 후 모든 슬라이드는 blue-900 배경 · aqua-500 라벨 · aqua-500 CTA (D-070). 슬라이드 데이터의 tone 이름은 유지 */
const HERO = { bg: 'bg-night', text: 'text-white', sub: 'text-white/70', eyebrow: 'text-clear', cta: 'plit-cta' };
const TONE = { night: HERO, cobalt: HERO, clear: HERO };
interface Slide { id: string; room?: boolean; eyebrow: string; title: string; desc: string; chips?: string[]; cta: string; cta2?: string; to: string; certId?: string; tone: keyof typeof TONE }

/** 기획전 배너 (데모 wce·Tw). 대표 챌린지 인원·마감일은 서버 값으로 채운다. */
function Banner({ list, enrolled }: { list: Offering[]; enrolled: Set<string> }) {
  const feat = list.find((o) => o.id === 'industrial-safety-2027-1' && !recruitState(o).closed) ?? list.find((o) => !recruitState(o).closed);
  const intro = list.find((o) => o.id === 'word-2027-1');
  const slides: Slide[] = [
    { id: 'b0', room: true, eyebrow: 'PLIT STUDY ROOM · 함께하는 자격증 도전', title: '자격증 공부,\n이제 혼자 하지 마세요', desc: '같은 시험을 준비하는 도전자들과 실시간으로 질문하고 응원하며 함께 합격에 도전하세요.', chips: ['실시간 채팅', '질문 게시판', '공부 인증', '함께하는 응원'], cta: '함께할 챌린지 찾기', cta2: '스터디룸 미리보기', to: '/', tone: 'cobalt' },
    { id: 'b1', eyebrow: 'PLIT 기획전', title: '자격증을 깨는\n가장 즐거운 방법', desc: '공부만 하세요. 합격 관리는 PLIT이 해요. 합격하면 최대 20,000P', cta: '플릿 알아보기', to: '/about', certId: 'industrial-safety', tone: 'night' },
    ...(feat ? [{ id: 'b2', eyebrow: '이번 주 대표 챌린지', title: `${feat.certName}\n${feat.durationDays}일 집중 루틴`, desc: `${seats(feat).total.toLocaleString()}명이 함께 도전 중 · 모집 마감 ${dLabel(feat.recruitDaysLeft)}`, cta: '챌린지 보기', to: `/challenges/${feat.id}`, certId: feat.certId, tone: 'cobalt' as const }] : []),
    ...(intro ? [{ id: 'b3', eyebrow: '첫 자격증 입문전', title: '3주면 충분한\n입문 자격증', desc: '워드프로세서 · 컴활 2급 · 바리스타 2급', cta: '입문 챌린지 보기', to: `/challenges/${intro.id}`, certId: 'word', tone: 'clear' as const }] : []),
    { id: 'b4', eyebrow: '무료 커리어 로드맵', title: '뭘 따야 할지\n모르겠다면', desc: '하고 싶은 일만 적으면 단계별로 추천해요', cta: '내 자격증 찾기', to: '/finder', certId: 'barista', tone: 'night' },
  ];
  const [i, setI] = useState(1);
  const [hold, setHold] = useState(false);
  const n = slides.length;
  useEffect(() => {
    if (hold || (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), 5000);
    return () => clearInterval(t);
  }, [hold, n]);
  const o = slides[i % n], s = TONE[o.tone];
  const room = feat?.id;
  const findAll = () => document.getElementById('all-title')?.closest('section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <section className={cx('relative overflow-hidden rounded-2xl transition-colors duration-500', s.bg)} aria-roledescription="carousel" aria-label="PLIT 기획전"
      onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocusCapture={() => setHold(true)} onBlurCapture={() => setHold(false)}>
      <div key={o.id} className="plx-slide grid grid-cols-[1fr_auto] items-center gap-4 p-6 md:p-10" aria-roledescription="slide" aria-label={`${(i % n) + 1} / ${n}`}>
        <div className="min-w-0">
          <div className={cx('text-xs font-bold md:text-sm', s.eyebrow)}>{o.eyebrow}</div>
          <h2 className={cx('mt-2 whitespace-pre-line text-[26px] font-bold leading-[1.2] tracking-tight md:text-[40px]', s.text)}>{o.title}</h2>
          <p className={cx('mt-3 max-w-md text-sm md:text-base', s.sub)}>{o.desc}</p>
          {o.room ? (
            <>
              <ul className="plx-chips mt-3" aria-label="스터디룸 기능">{o.chips!.map((c) => <li key={c} className="plx-chip">{c}</li>)}</ul>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={findAll} className={cx('inline-flex min-h-[44px] items-center rounded-xl px-4 text-sm font-bold', s.cta)}>{o.cta}</button>
                {room && (
                  <Link href={`/study-room/${room}`} className="plx-cta2 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-sm font-bold">
                    <MessageCircle size={16} aria-hidden />{enrolled.has(room) ? '스터디룸 입장' : o.cta2}
                  </Link>
                )}
              </div>
            </>
          ) : (
            <Link href={o.to} prefetch={false} className={cx('mt-5 inline-flex min-h-[44px] items-center rounded-xl px-4 text-sm font-bold', s.cta)}>{o.cta}</Link>
          )}
        </div>
        {o.certId && <CertPhoto cert={{ id: o.certId, name: o.title.replace('\n', ' '), field: 'biz' }} big className="hidden aspect-square w-[180px] rounded-2xl sm:block md:w-[240px]" />}
      </div>
      <div className="absolute bottom-4 right-4 flex items-center gap-1">
        <button type="button" onClick={() => setI((x) => (x - 1 + n) % n)} className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.12] text-white" aria-label="이전 배너"><ChevronLeft size={18} aria-hidden /></button>
        <span className="num min-w-[44px] rounded-full bg-white/[0.12] px-2 py-1.5 text-center text-xs font-bold text-white" aria-live="polite">{(i % n) + 1} / {n}</span>
        <button type="button" onClick={() => setI((x) => (x + 1) % n)} className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.12] text-white" aria-label="다음 배너"><ChevronRight size={18} aria-hidden /></button>
      </div>
    </section>
  );
}

/** 인기 랭킹 (데모 E2) — 참여 인원 기준 */
function Ranking({ ranked }: { ranked: Offering[] }) {
  return (
    <section className="rounded-2xl bg-surface p-5" aria-labelledby="ranking-title">
      <div className="flex items-baseline justify-between"><h2 id="ranking-title" className="text-lg font-bold">인기 랭킹</h2><span className="text-xs text-ink-mute">참여 인원 기준</span></div>
      <ol className="mt-3 space-y-1">
        {ranked.slice(0, 5).map((o, r) => {
          const s = seats(o);
          return (
            <li key={o.id}>
              <Link href={`/challenges/${o.id}`} className="flex min-h-[64px] items-center gap-3 rounded-xl py-1.5 hover:bg-ink/5">
                <span className={cx('num w-6 shrink-0 text-center text-xl font-extrabold', r < 3 ? 'text-cobalt' : 'text-ink-mute')}>{r + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-semibold">{o.certName}</div>
                  <div className="plit-bar mt-1" aria-hidden><div className="plit-bar-fill" style={{ width: `${Math.min(100, s.pct)}%` }} /></div>
                  <div className="mt-0.5 flex items-center gap-1 text-xs"><span className="num font-bold text-cobalt">{s.pct}%</span><span className="text-ink-mute">모집 · {s.total}명</span>{s.pct >= 90 && <span className="plit-badge-hot">마감 임박</span>}</div>
                </div>
                <CertPhoto cert={{ id: o.certId, name: o.certName, field: o.field }} className="h-14 w-14 shrink-0 rounded-lg" />
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** 카테고리 아이콘 줄 (데모 Sce) */
function Categories({ value, onPick }: { value: string; onPick: (id: string) => void }) {
  return (
    <nav aria-label="카테고리" className="scroll-x -mx-4 px-4 md:mx-0 md:px-0">
      <ul className="flex gap-1 md:justify-between">
        {CATEGORIES.map((c) => {
          const on = value === c.id, art = FIELD_ART[c.id], Icon = art?.icon;
          return (
            <li key={c.id}>
              <button type="button" onClick={() => onPick(c.id)} aria-pressed={on} className="flex w-[68px] flex-col items-center gap-1.5 rounded-xl py-1.5 md:w-[88px]">
                <span className={cx('flex h-14 w-14 items-center justify-center rounded-2xl transition md:h-16 md:w-16', on && 'shadow-[inset_0_0_0_2px_rgb(var(--cobalt))]')} style={{ background: on || c.id === 'all' ? 'rgb(var(--surface))' : art.bg }}>
                  {c.id === 'all' ? <LayoutGrid size={26} className="text-ink" aria-hidden /> : <Icon size={26} color={art.fg} strokeWidth={1.8} aria-hidden />}
                </span>
                <span className={cx('text-xs font-semibold md:text-[13px]', on ? 'text-ink' : 'text-ink-soft')}>{c.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Rail({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <section className="mt-10" aria-label={title}>
      <div className="mb-3 flex items-baseline gap-3"><h2 className="text-lg font-bold md:text-xl">{title}</h2>{desc && <span className="text-sm text-ink-mute">{desc}</span>}</div>
      <div className="scroll-x -mx-4 flex gap-3 px-4 pb-1 md:-mx-8 md:gap-4 md:px-8">{children}</div>
    </section>
  );
}

/** 오픈 예정 카드 (데모 jce): 오픈까지 남은 날 · 오픈 알림 신청 토글 (서버 저장) */
type Upcoming = Offering;
function UpcomingCard({ o, on, onToggle, busy }: { o: Upcoming; on: boolean; onToggle: () => void; busy: boolean }) {
  return (
    <article className="flex w-[200px] shrink-0 flex-col md:w-[240px]" aria-label={`${o.certName} ${o.round} 오픈 예정`}>
      <div className="relative overflow-hidden rounded-xl">
        <CertPhoto cert={{ id: o.certId, name: o.certName, field: o.field }} className="aspect-[4/3] w-full opacity-90" />
        <span className="num absolute left-2 top-2 rounded-md bg-night px-2 py-0.5 text-xs font-bold text-white">{o.openInDays == null ? '오픈 예정' : o.openInDays === 0 ? '오늘 오픈' : `${o.openInDays}일 후 오픈`}</span>
      </div>
      <h3 className="mt-3 text-[15px] font-bold leading-snug">{o.certName}</h3>
      <p className="text-[13px] text-ink-soft">{o.round}</p>
      <button type="button" onClick={onToggle} disabled={busy} aria-pressed={on}
        className={cx('mt-2 flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-sm font-semibold transition disabled:opacity-60', on ? 'bg-cobalt-tint text-cobalt' : 'border border-ink-line bg-surface text-ink')}>
        {on ? <BellRing size={15} aria-hidden /> : <Bell size={15} aria-hidden />} {on ? '알림 신청됨' : '오픈 알림 신청'}
      </button>
    </article>
  );
}

function UpcomingRail() {
  const { me } = useAuth();
  const up = useApi<Upcoming[]>('/challenges/upcoming');
  const mine = useApi<string[]>(me ? '/me/open-alerts' : null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const on = new Set(me ? mine.data ?? [] : []);
  if (!up.data?.length) return null;
  const toggle = async (id: string) => {
    if (!me) { window.location.href = `/login?next=${encodeURIComponent('/')}`; return; }
    const was = on.has(id); setBusy(id); setErr(null);
    mine.setData((p) => (was ? (p ?? []).filter((x) => x !== id) : [...(p ?? []), id]));
    try { await api(`/challenges/${id}/open-alert`, { method: was ? 'DELETE' : 'PUT' }); }
    catch (e) { mine.setData((p) => (was ? [...(p ?? []), id] : (p ?? []).filter((x) => x !== id))); setErr(e instanceof Error ? e.message : '잠시 후 다시 시도해주세요.'); up.reload(); }
    finally { setBusy(null); }
  };
  return (
    <>
      <Rail title="오픈 예정" desc="알림을 신청하면 오픈 때 알려드려요">
        {up.data.map((o) => <UpcomingCard key={o.id} o={o} on={on.has(o.id)} busy={busy === o.id} onToggle={() => toggle(o.id)} />)}
      </Rail>
      {err && <p role="alert" className="mt-2 text-sm font-semibold text-risk">{err}</p>}
    </>
  );
}

export default function Home() {
  const { me } = useAuth();
  const { data, error, loading, reload } = useApi<Offering[]>('/challenges');
  const ads = useApi<{ every: number; campaigns: AdCampaign[] }>('/ads/feed');
  const member = useMemberState();
  const plans = usePlans();
  const maxReward = rewardOf(plans, 'PREMIUM');
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'popular' | 'deadline' | 'easy'>('popular');
  const [shown, setShown] = useState(PAGE);
  const allRef = useRef<HTMLElement>(null);
  const list = useMemo(() => data ?? [], [data]);

  const ranked = useMemo(() => list.filter((o) => !recruitState(o).closed).sort((a, b) => seats(b).total - seats(a).total), [list]);
  const closing = useMemo(() => list.map((o) => ({ o, rs: recruitState(o) })).filter(({ rs }) => !rs.closed && rs.d <= 7).sort((a, b) => a.rs.d - b.rs.d).slice(0, 8).map(({ o }) => o), [list]);
  const filtered = useMemo(() => {
    const k = q.trim().toLowerCase();
    return list.filter((o) => (cat === 'all' || o.field === cat) && (!k || o.certName.toLowerCase().includes(k))).sort((a, b) => {
      if (sort === 'easy') return a.difficulty - b.difficulty || b.popularity - a.popularity;
      if (sort === 'deadline') { const c = (o: Offering) => (recruitState(o).closed ? 1 : 0); return c(a) - c(b) || a.recruitEnd.localeCompare(b.recruitEnd); }
      return b.popularity + seats(b).total - (a.popularity + seats(a).total);
    });
  }, [list, cat, q, sort]);
  const page = filtered.slice(0, shown), done = shown >= filtered.length;
  const reset = () => setShown(PAGE);
  const pick = (id: string) => { setCat(id); reset(); allRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const card = (o: Offering, rail?: boolean) => (
    <ChallengeCard key={o.id} o={o} rail={rail} fav={member.favs.has(o.certId)} enrolled={member.enrolledOfferings.has(o.id)} maxReward={maxReward} onFav={() => member.toggleFav(o.certId)} />
  );

  if (loading) return <Spinner />;
  if (error) return <ErrorBox message={error.message} onRetry={reload} />;
  return (
    <div>
      {me && <TodayBar enrollments={member.enrollments} />}
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <Banner list={list} enrolled={member.enrolledOfferings} />
        <div className="hidden lg:block"><Ranking ranked={ranked} /></div>
      </div>
      <div className="mt-6 md:mt-8"><Categories value={cat} onPick={pick} /></div>
      <div className="mt-6 lg:hidden"><Ranking ranked={ranked} /></div>
      {closing.length > 0 && <Rail title="마감 임박" desc="모집 마감 7일 이내">{closing.map((o) => card(o, true))}</Rail>}
      <UpcomingRail />

      <section ref={allRef} className="mt-12 scroll-mt-[calc(env(safe-area-inset-top,0px)+72px)]" aria-labelledby="all-title">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h2 id="all-title" className="text-lg font-bold md:text-xl">
            {cat === 'all' ? '전체 챌린지' : `${CATEGORIES.find((c) => c.id === cat)?.label} 챌린지`}
            <span className="ml-2 text-sm font-medium text-ink-mute">{filtered.length}개</span>
          </h2>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <label htmlFor="cert-search" className="sr-only">자격증 이름 검색</label>
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-surface px-3 focus-within:ring-2 focus-within:ring-cobalt sm:w-72 sm:flex-none">
              <Search size={18} className="shrink-0 text-ink-mute" aria-hidden />
              <input id="cert-search" value={q} onChange={(e) => { setQ(e.target.value); reset(); }} placeholder="자격증 이름 검색" className="h-11 w-full min-w-0 bg-transparent text-[16px] outline-none placeholder:text-ink-mute" />
            </div>
            <label className="sr-only" htmlFor="sort">정렬</label>
            <select id="sort" value={sort} onChange={(e) => { setSort(e.target.value as typeof sort); reset(); }} className="h-11 shrink-0 rounded-xl border border-ink-line bg-surface px-3 text-sm font-semibold">
              <option value="popular">인기순</option><option value="deadline">마감 임박순</option><option value="easy">입문순</option>
            </select>
          </div>
        </div>
        <div className="scroll-x -mx-4 mb-5 flex gap-2 px-4 md:mx-0 md:px-0" role="group" aria-label="카테고리 필터">
          {CATEGORIES.map((c) => <Chip key={c.id} active={cat === c.id} onClick={() => { setCat(c.id); reset(); }}>{c.label}</Chip>)}
        </div>
        {filtered.length === 0 ? (
          <Empty icon={<SearchX size={36} />} title={`'${q}'에 맞는 챌린지가 없어요`} desc="자격증 이름을 다시 확인하거나, 내 자격증 찾기에서 목표로 검색해보세요."
            action={<div className="flex flex-wrap justify-center gap-2">
              <Button variant="outline" onClick={() => { setQ(''); setCat('all'); reset(); }}>검색 초기화</Button>
              <Link href="/finder" className="inline-flex min-h-[44px] items-center rounded-xl bg-cobalt px-4 font-semibold text-white">내 자격증 찾기</Link>
            </div>} />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-x-3 gap-y-7 md:grid-cols-3 md:gap-x-5 lg:grid-cols-4 xl:grid-cols-5">
              {withAds(page, ads.data?.campaigns ?? [], ads.data?.every ?? 6, 'home-feed').map((row) => row.kind === 'ad'
                ? <FeedAdCard key={`ad-${row.placement}`} c={row.c} placement={row.placement} />
                : card(row.item))}
            </div>
            <div className="mt-10 flex justify-center">
              <Button variant="outline" size="lg" disabled={done} onClick={() => setShown((s) => s + PAGE)} className={cx('min-w-[220px]', done && '!border-transparent !bg-transparent')}>
                {done ? '모두 봤어요' : `더보기 (${page.length} / ${filtered.length})`}
              </Button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
