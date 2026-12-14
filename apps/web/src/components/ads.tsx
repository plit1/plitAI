'use client';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { adEvent } from '@/lib/ads';
import { Badge } from './ui';
import { BookOpen, Briefcase, ChevronRight, Megaphone, ShieldCheck, type LucideIcon } from 'lucide-react';

export interface AdCampaign { id: string; category: string; categoryLabel: string; advertiserName: string; title: string; description: string; detail: string[]; ctaText: string; topics: string[]; collectsContact: boolean; isDemo: boolean; disclosure: string }

/** 피드 광고 카드: 화면에 절반 이상 보이면 노출 1회 기록, 누르면 클릭 기록 후 상세로 */
export function AdCard({ c, placement }: { c: AdCampaign; placement: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { adEvent(c.id, 'IMPRESSION', placement); io.disconnect(); } }, { threshold: 0.5 });
    io.observe(el); return () => io.disconnect();
  }, [c.id, placement]);
  return (
    <li>
      <Link ref={ref} href={`/ads/${c.id}?p=${placement}`} onClick={() => adEvent(c.id, 'CLICK', placement)} className="card flex h-full flex-col gap-1 border-gold/40 p-4 hover:shadow-md" data-testid="ad-card">
        <div className="flex flex-wrap gap-1"><Badge tone="gold">광고</Badge><Badge tone="mute">{c.categoryLabel}</Badge>{c.isDemo && <Badge tone="mute">예시 광고주</Badge>}</div>
        <p className="mt-1 font-bold">{c.title}</p>
        <p className="line-clamp-2 text-sm text-ink-soft">{c.description}</p>
        <p className="text-xs text-ink-mute">{c.advertiserName}</p>
        <span className="mt-auto pt-2 text-sm font-bold text-cobalt">{c.ctaText} →</span>
      </Link>
    </li>
  );
}

/** 카드 every 장마다 광고 1개, 같은 광고 연속 금지 (서버 규칙과 동일) */
export function withAds<T>(items: T[], campaigns: AdCampaign[], every: number, prefix = 'finder') {
  const out: ({ kind: 'item'; item: T } | { kind: 'ad'; c: AdCampaign; placement: string })[] = [];
  let i = 0, last: string | null = null;
  items.forEach((it, idx) => {
    out.push({ kind: 'item', item: it });
    if ((idx + 1) % every === 0 && campaigns.length) {
      const c = campaigns[i % campaigns.length];
      if (c.id !== last) { out.push({ kind: 'ad', c, placement: `${prefix}-${i}` }); last = c.id; }
      i++;
    }
  });
  return out;
}

const AD_CAT: Record<string, { label: string; tone: string }> = { INSURANCE: { label: '보험', tone: 'ins' }, ACADEMY: { label: '교육', tone: 'aca' }, HR: { label: '채용', tone: 'hr' } };
const AD_ICON: Record<string, LucideIcon> = { INSURANCE: ShieldCheck, ACADEMY: BookOpen, HR: Briefcase };

/** 홈 챌린지 목록 사이 광고 카드 — 데모 v3.0 GxAdCard 모양. 노출·클릭 측정은 AdCard 와 같다. */
export function FeedAdCard({ c, placement }: { c: AdCampaign; placement: string }) {
  const ref = useRef<HTMLElement>(null);
  const cat = AD_CAT[c.category] ?? { label: c.categoryLabel, tone: 'ins' }, Icon = AD_ICON[c.category] ?? Megaphone;
  useEffect(() => {
    const el = ref.current; if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting && e.intersectionRatio >= 0.5)) { adEvent(c.id, 'IMPRESSION', placement); io.disconnect(); } }, { threshold: [0.5] });
    io.observe(el); return () => io.disconnect();
  }, [c.id, placement]);
  return (
    <article ref={ref} className={`group relative flex flex-col rounded-2xl p-2 gx-ad-card gx-ad-${cat.tone}`} aria-label={`광고 · ${c.advertiserName} · ${c.title}`} data-testid="ad-card">
      <Link href={`/ads/${c.id}?p=${placement}`} onClick={() => adEvent(c.id, 'CLICK', placement)} className="flex flex-1 flex-col rounded-xl focus-visible:outline-offset-4">
        <div className="relative overflow-hidden rounded-xl">
          <div className={`relative aspect-[4/3] w-full overflow-hidden transition duration-300 group-hover:scale-[1.03] gx-ad-cover gx-ad-${cat.tone}`} role="img" aria-label={`${c.title} 광고 커버 · 자체 제작 일러스트`}>
            <svg viewBox="0 0 320 240" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
              <circle cx="248" cy="66" r="92" className="gx-ad-accent" opacity=".6" />
              <rect x="-30" y="150" width="190" height="190" rx="36" className="gx-ad-accent" opacity=".38" transform="rotate(-12 60 240)" />
              <path d="M0 190 Q160 150 320 200 L320 240 L0 240Z" className="gx-ad-ink" opacity=".08" />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center"><Icon size={54} strokeWidth={1.4} className="gx-ad-fg" aria-hidden /></div>
          </div>
          <span className="gx-ad-badge absolute left-2 top-2">광고 · AD</span>
        </div>
        <div className="flex flex-1 flex-col px-1 pb-1 pt-3">
          <div className="flex items-baseline gap-1.5">
            <span className="text-[13px] font-bold gx-ad-fg">{cat.label} 파트너</span>
            {c.isDemo && <span className="ml-auto text-xs font-semibold text-ink-mute">예시 광고주</span>}
          </div>
          <div className="mt-1.5 h-[3px] rounded-full gx-ad-rule" aria-hidden />
          <h3 className="mt-2 line-clamp-2 text-[15px] font-bold leading-snug md:text-base">{c.title}</h3>
          <p className="mt-0.5 line-clamp-1 text-[13px] text-ink-soft">{c.description}</p>
          <div className="mt-2 text-xs text-ink-mute">{c.advertiserName}</div>
          <span className="mt-auto pt-2"><span className="flex min-h-[36px] items-center justify-center gap-1 rounded-lg text-sm font-bold gx-ad-cta">{c.ctaText} <ChevronRight size={15} aria-hidden /></span></span>
        </div>
      </Link>
    </article>
  );
}
