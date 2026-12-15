'use client';
/**
 * MY — 데모 v3.0 MY(Tce) 와 같은 구성: 프로필 카드 · 6칸 통계 · 플릿 부스터 패스 · AI 자격증 추천 · 취업/창업 준비 · 나의 메이트 · Achievement · 찜한 챌린지 · 메뉴.
 * 숫자는 /me/summary 의 실제 기록만 쓴다 (데모의 시연용 과거 이력 가산값·시연 컨트롤은 넣지 않음).
 */
import Link from 'next/link';
import { ChevronRight, Clock, Flame, Heart, Medal, Trophy } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { useRequireLogin } from '@/lib/use-login';
import { ErrorBox, Spinner } from '@/components/ui';
import { ButtonLink, Card, cx, Num, PageHead } from '@/components/demo-ui';
import { CertIcon } from '@/components/cert-art';
import { FinderMyCard } from '@/components/finder';
import { MyPassesCard, SummaryPass } from '@/components/booster';
import { GxPetArt } from '@/components/pet-art';

interface Summary {
  nickname: string;
  stats: { challenges: number; clears: number; studyMin: number; bestStreak: number; points: number; coupons: number };
  passes: { active: number; items: SummaryPass[] };
  favorites: { certId: string; name: string; field: string; offering: { id: string; round: string } | null }[];
  jobs: { regions: string[]; roles: string[]; verified: number; claimed: number; preparing: number; saved: number };
  startup: { industryName: string | null; sido: string; sigungu: string; stageLabel: string; roadmap: { done: number; total: number }; savedPrograms: number };
}
interface Mate { adopted: boolean; pet: { species: 'DOG' | 'CAT'; name: string; costume: string } | null; xp: number; level: number; stage: { label: string }; progress: { pct: number; toNext: number; to: number | null }; condition: { key: string; label: string; message: string }; title: string }

const MENU: [string, string][] = [
  ['내 챌린지', '/my-challenges'], ['플릿 부스터 패스 · 결제 내역', '/my/passes'], ['AI 부스터 분석', '/ai'], ['포인트 내역', '/my/points'],
  ['내 쿠폰', '/mall/coupons'], ['플릿 소개', '/about'], ['친구 초대', '/referral'], ['계정 설정', '/my/account'],
];

function JobsCard({ j }: { j: Summary['jobs'] }) {
  return (
    <section className="jb-my">
      <div className="rf-sec-head"><h2 className="rf-h2">취업 준비</h2><ButtonLink href="/jobs" size="sm" variant="ghost">취업하기</ButtonLink></div>
      <div className="jb-my-grid">
        <Link href="/jobs/settings" className="jb-my-item"><span>취업 희망정보</span><strong>{j.regions.slice(0, 2).join('·') || '지역 무관'}</strong><small>{j.roles.slice(0, 2).join('·') || '희망 조건 설정하기'}</small></Link>
        <Link href="/jobs/settings" className="jb-my-item"><span>자격증 상태</span><strong>{`검증 ${j.verified} · 신고 ${j.claimed}`}</strong><small>{`준비 중 ${j.preparing}`}</small></Link>
        <Link href="/jobs/saved" className="jb-my-item"><span>관심공고</span><strong>{`${j.saved}건`}</strong><small>마감 임박 공고 확인</small></Link>
      </div>
    </section>
  );
}

function StartupCard({ s }: { s: Summary['startup'] }) {
  return (
    <section className="jb-my su-my">
      <div className="rf-sec-head"><h2 className="rf-h2">창업 준비</h2><ButtonLink href="/startup" size="sm" variant="ghost">창업하기</ButtonLink></div>
      <div className="jb-my-grid">
        <Link href="/startup" className="jb-my-item"><span>창업 희망정보</span><strong>{s.industryName ?? '업종 미정'}</strong><small>{s.sigungu ? `${s.sido} ${s.sigungu} · ${s.stageLabel}` : '지역 설정하기'}</small></Link>
        <Link href="/startup/roadmap" className="jb-my-item"><span>창업 로드맵</span><strong>{`${s.roadmap.total ? Math.round((s.roadmap.done / s.roadmap.total) * 100) : 0}%`}</strong><small>{`${s.roadmap.done}/${s.roadmap.total}단계 완료`}</small></Link>
        <Link href="/startup/programs" className="jb-my-item"><span>관심 지원사업</span><strong>{`${s.savedPrograms}건`}</strong><small>지원사업 · 자금 둘러보기</small></Link>
      </div>
    </section>
  );
}

function MateCard() {
  const { data: m } = useApi<Mate>('/me/mate');
  return (
    <section id="mate" aria-labelledby="mate-title" className="mt-8">
      <h2 id="mate-title" className="mb-3 text-lg font-bold">나의 메이트</h2>
      {!m ? <Card className="p-6"><Spinner /></Card> : !m.adopted || !m.pet ? (
        <Card className="flex flex-col items-center text-center">
          <div className="flex gap-2"><GxPetArt species="DOG" level={1} size={92} still /><GxPetArt species="CAT" level={1} size={92} still /></div>
          <p className="mt-2 font-bold">아직 메이트가 없어요</p>
          <p className="mt-1 text-sm text-ink-soft">강아지 또는 고양이 한 마리를 골라 함께 성장해요.</p>
          <ButtonLink href="/my/mate" className="mt-4">메이트 고르기</ButtonLink>
        </Card>
      ) : (
        <Card className="p-6">
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
            <span className="shrink-0 rounded-3xl bg-paper p-2"><GxPetArt species={m.pet.species} level={m.level} costume={m.pet.costume} condition={m.condition.key} size={140} /></span>
            <div className="w-full min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2"><b className="text-xl">{m.pet.name}</b><span className="num rounded-md bg-night px-2 py-0.5 text-xs font-extrabold text-white">LV.{m.level} {m.stage.label}</span></div>
              <p className="mt-1 text-sm text-ink-soft">{m.title} · 컨디션 {m.condition.label}</p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuenow={m.progress.pct} aria-valuemin={0} aria-valuemax={100} aria-label="다음 단계까지 XP"><div className="h-full rounded-full bg-clear" style={{ width: `${m.progress.pct}%` }} /></div>
              <p className="mt-1 text-xs text-ink-mute">누적 {m.xp.toLocaleString('ko-KR')} XP{m.progress.to != null ? ` · 다음 단계까지 ${m.progress.toNext.toLocaleString('ko-KR')} XP` : ''}</p>
              <ButtonLink href="/my/mate" size="sm" variant="outline" className="mt-4">메이트 관리</ButtonLink>
            </div>
          </div>
        </Card>
      )}
    </section>
  );
}

export default function My() {
  const { ready } = useRequireLogin('/my');
  const { me } = useAuth();
  const { data: s, error, reload } = useApi<Summary>(ready ? '/me/summary' : null);
  if (!ready || !me) return <Spinner />;
  if (error) return <ErrorBox message={error.message} onRetry={reload} />;
  if (!s) return <Spinner />;
  const c = s.stats.clears, hours = Math.floor(s.stats.studyMin / 60);
  const ach = [
    { id: 'first', label: 'FIRST CLEAR', desc: '첫 합격 승인', done: c >= 1, Icon: Trophy },
    { id: 'streak', label: '7 DAY STREAK', desc: '7일 연속 공부', done: s.stats.bestStreak >= 7, Icon: Flame },
    { id: 'three', label: '3 CLEAR', desc: `합격 승인 ${Math.min(c, 3)}/3`, done: c >= 3, Icon: Medal },
    { id: 'hours', label: '100 HOURS', desc: `누적 ${Math.min(hours, 100)}/100시간`, done: hours >= 100, Icon: Clock },
  ];
  const tiles: { label: string; value: string | number; unit: string; to: string }[] = [
    { label: '참여 챌린지', value: s.stats.challenges, unit: '개', to: '/my-challenges' },
    { label: '합격 인증', value: c, unit: '건', to: '/my-challenges' },
    { label: '누적 공부', value: hours, unit: '시간', to: '/my-challenges' },
    { label: '최고 Streak', value: s.stats.bestStreak, unit: '일', to: '/my-challenges' },
    { label: '포인트', value: s.stats.points.toLocaleString('ko-KR'), unit: 'P', to: '/my/points' },
    { label: '쿠폰', value: s.stats.coupons, unit: '장', to: '/mall/coupons' },
  ];
  return (
    <div className="mx-auto max-w-3xl">
      <PageHead title="MY" />
      <section className="-mt-2 flex items-center gap-4 rounded-3xl bg-night p-6 text-white">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-cobalt text-2xl font-bold">{s.nickname.slice(0, 1)}</span>
        <div className="min-w-0">
          <div className="text-xl font-bold">{s.nickname}</div>
          <div className="num mt-1 inline-block rounded-md bg-clear px-2 py-0.5 text-xs font-extrabold text-night">{c >= 3 ? 'CLEAR MASTER' : `CLEAR ${c}회`}</div>
          <div className="mt-1 text-sm text-white/60">자격증 {c}개 CLEAR · 다음 목표를 향해 성장 중</div>
        </div>
      </section>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {tiles.map((t) => (
          <Link key={t.label} href={t.to} className="rounded-2xl bg-surface p-4 hover:ring-2 hover:ring-ink-line">
            <div className="text-xs text-ink-mute">{t.label}</div>
            <Num value={t.value} unit={t.unit} className="mt-1 block text-2xl" />
          </Link>
        ))}
      </div>
      <p className="mt-2 text-xs text-ink-mute">PLIT 에 기록된 내 학습·인증 기록만 집계해요. 포인트는 테스트용 가상 포인트예요.</p>
      <MyPassesCard active={s.passes.active} items={s.passes.items} />
      <FinderMyCard />
      <JobsCard j={s.jobs} />
      <StartupCard s={s.startup} />
      <MateCard />
      <h2 className="mb-3 mt-8 text-lg font-bold">Achievement</h2>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ach.map(({ id, label, desc, done, Icon }) => (
          <li key={id} className={cx('rounded-2xl p-4', done ? 'bg-clear-tint' : 'bg-surface')}>
            <Icon size={22} className={done ? 'text-clear-deep' : 'text-ink-mute'} aria-hidden />
            <div className={cx('num mt-3 text-sm font-extrabold', !done && 'text-ink-mute')}>{label}</div>
            <div className="mt-0.5 text-xs text-ink-soft">{done ? '달성' : desc}</div>
          </li>
        ))}
      </ul>
      <h2 className="mb-3 mt-8 flex items-center gap-2 text-lg font-bold"><Heart size={18} className="text-risk" aria-hidden /> 찜한 챌린지</h2>
      {s.favorites.length === 0 ? (
        <p className="rounded-2xl bg-surface p-5 text-sm text-ink-soft">챌린지 카드의 하트를 누르면 여기 모여요.</p>
      ) : (
        <ul className="space-y-2">
          {s.favorites.map((f) => (
            <li key={f.certId}>
              <Link href={f.offering ? `/challenges/${f.offering.id}` : `/finder?mode=search&q=${encodeURIComponent(f.name)}`} className="flex min-h-[64px] items-center gap-3 rounded-2xl bg-surface p-3">
                <CertIcon cert={{ id: f.certId, field: f.field, name: f.name }} />
                <span className="flex-1 font-semibold">{f.name}{!f.offering && <small className="ml-2 font-normal text-ink-mute">모집 중인 회차 없음</small>}</span>
                <ChevronRight size={18} className="text-ink-mute" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <ul className="mt-8 divide-y divide-ink-line rounded-2xl bg-surface">
        {MENU.map(([label, href]) => (
          <li key={href}><Link href={href} className="flex min-h-[56px] items-center justify-between px-5 font-semibold">{label} <ChevronRight size={18} className="text-ink-mute" aria-hidden /></Link></li>
        ))}
      </ul>
    </div>
  );
}
