'use client';
/** 챌린지 카드 — 데모 v3.0 P2 와 같은 모양 (사진·모집률·남은 날·참여 인원·최대 보상·난이도·찜) */
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { CertPhoto } from './cert-art';
import { CHALLENGE_TYPE, Difficulty, P, Tag, cx } from './demo-ui';
import { type Offering, recruitState, seats } from '@/lib/challenges';

export function ChallengeCard({ o, rail, fav, enrolled, maxReward, onFav }: { o: Offering; rail?: boolean; fav: boolean; enrolled: boolean; maxReward: number | null; onFav: () => void }) {
  const s = seats(o), l = recruitState(o), cert = { id: o.certId, name: o.certName, field: o.field };
  return (
    <article className={cx('group relative flex flex-col', rail && 'w-[200px] shrink-0 md:w-[240px]')}>
      <Link href={`/challenges/${o.id}`} className="flex flex-1 flex-col rounded-xl focus-visible:outline-offset-4">
        <div className="relative overflow-hidden rounded-xl">
          <CertPhoto cert={cert} className="aspect-[4/3] w-full transition duration-300 group-hover:scale-[1.03]" />
          <div className="absolute bottom-2 left-2 flex gap-1">
            {enrolled ? <Tag tone="clear">참여 중</Tag> : l.tone === 'risk' && <Tag tone="risk" className="!bg-risk !text-white">{l.label}</Tag>}
            {l.closed && <Tag tone="dark">{l.label}</Tag>}
          </div>
        </div>
        <div className="flex flex-1 flex-col pt-3">
          <div className="flex items-baseline gap-1.5">
            <span className={cx('num text-[19px] font-extrabold leading-none md:text-xl', l.closed ? 'text-ink-mute' : 'text-cobalt')}>{s.pct}%</span>
            <span className="text-[13px] font-semibold text-ink-soft">모집</span>
            <span className="ml-auto text-xs font-semibold text-ink-mute">{l.closed ? '종료' : l.d === 0 ? '오늘 마감' : `${l.d}일 남음`}</span>
          </div>
          <div className="mt-1.5 h-[3px] overflow-hidden rounded-full bg-ink/10" aria-hidden>
            <div className={cx('h-full', l.closed ? 'bg-ink-mute' : 'bg-cobalt')} style={{ width: `${s.pct}%` }} />
          </div>
          <h3 className="mt-2 line-clamp-2 text-[15px] font-bold leading-snug md:text-base">{o.certName}</h3>
          <p className="mt-0.5 line-clamp-1 text-[13px] text-ink-soft">{o.tagline}</p>
          <div className="mt-2 text-xs text-ink-mute">
            <span className="num font-semibold text-ink-soft">{s.total.toLocaleString()}</span>명 참여 ·{' '}
            <span className="hidden sm:inline">플릿런 {s.free} · 플릿 부스터 패스 {s.premium} · </span>
            {maxReward !== null && <span className="font-semibold text-gold">최대 {P(maxReward)}</span>}
          </div>
          {!rail && (
            <div className="mt-1.5 hidden items-center gap-2 text-xs text-ink-mute sm:flex">
              <Difficulty level={o.difficulty} /><span>{CHALLENGE_TYPE[o.challengeType] ?? ''} · {o.durationDays}일</span>
            </div>
          )}
        </div>
      </Link>
      <button type="button" onClick={onFav} aria-pressed={fav} aria-label={fav ? `${o.certName} 찜 해제` : `${o.certName} 찜하기`} className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center">
        <Heart size={22} strokeWidth={2} className={fav ? 'fill-risk text-risk drop-shadow' : 'fill-black/20 text-white drop-shadow'} />
      </button>
    </article>
  );
}
