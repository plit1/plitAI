'use client';
/**
 * 챌린지 기록(참여) 화면 공통 — 데모 v3.0 의 ha(기록 머리줄)·ei(진행 막대)와 같은 모양.
 * 대시보드·오늘 공부·CLEAR 관리 화면이 같은 GET /enrollments/:id/dashboard 응답을 쓴다.
 */
import { cx, dLabel, PlanTag } from './demo-ui';

export interface Session { id: string; status: 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'CANCELLED'; elapsedSec: number }
export interface Rank { rank: number; of: number; topPct?: number }
export interface Dash {
  enrollmentId: string; offeringId: string;
  plan: 'FREE' | 'PREMIUM'; cert: { id: string; name: string; field: string }; round: string; examDate: string; daysLeft: number;
  verification: 'REVIEWING' | 'NEEDS_FIX' | 'APPROVED' | 'FAILED' | 'REJECTED' | null;
  reward: number; recommendedProgress: number; weekRequiredMin: number; requiredTotalMin: number; recommendedDailyMin: number;
  record: {
    progress: number; totalMin: number; todayMin: number; weekMin: number; streak: number; lastStudyDate: string | null;
    accuracy: number | null; expectedScore: number | null; clearModeStarted: boolean;
    subjects: { name: string; progress: number; accuracy: number }[];
    missions: { id: string; title: string; done: boolean; priority?: boolean }[];
  };
  index: { label: string; value: number | null; explanation: string[]; disclaimer: string };
  comparison: {
    sample: number; fullSample: number; minSample: number; winPct: number; groupAvg7: number | null; myAvg7: number | null; note: string | null; rankNote?: string;
    wdl: { status: 'WIN' | 'DRAW' | 'LOSE' | 'UNAVAILABLE'; reason: string | null; gapMin: number | null; gapPct: number | null };
    ranks: { today: Rank | null; recent7: Rank | null; cumulative: Rank | null } | null;
    today: { me: number; allAvg: number; activeAvg: number; active: number } | null;
  };
  openSession: Session | null;
}

/** 데모 ht.clearModeDays */
export const CLEAR_MODE_DAYS = 7;
export const isClearMode = (d: Dash) => d.daysLeft > 0 && d.daysLeft <= CLEAR_MODE_DAYS;
export const isEnded = (d: Dash) => d.daysLeft <= 0;
/** 데모 gf — 오늘 권장시간 달성률 */
export const todayPct = (d: Dash) => (d.recommendedDailyMin === 0 ? 0 : Math.min(100, Math.round((d.record.todayMin / d.recommendedDailyMin) * 100)));
/** 데모 Ov — 00:00:00 */
export const clock = (s: number) => { const t = Math.max(0, Math.floor(s)), p = (n: number) => String(n).padStart(2, '0'); return `${p(Math.floor(t / 3600))}:${p(Math.floor((t % 3600) / 60))}:${p(t % 60)}`; };

/** 데모 ha — 자격증명 · 요금제 · D-day */
export function RecordHead({ d, onDark, className }: { d: Dash; onDark?: boolean; className?: string }) {
  return (
    <div className={cx('flex flex-wrap items-center gap-2 text-sm', className)}>
      <span className="font-semibold">{d.cert.name}</span>
      <span className={onDark ? 'text-white/60' : 'text-ink-mute'}>{d.round}</span>
      {onDark && d.plan === 'PREMIUM' ? <span className="rounded-md bg-white px-2 py-0.5 text-xs font-semibold text-night">플릿 부스터 패스</span> : <PlanTag plan={d.plan} />}
      <span className={cx('num rounded-md px-2 py-0.5 text-xs font-bold', d.daysLeft <= 7 ? 'bg-risk text-white' : onDark ? 'bg-white/15 text-white' : 'bg-night text-white')}>{dLabel(d.daysLeft)}</span>
    </div>
  );
}

/** 데모 ei — 진행 막대 (marker: 권장 위치) */
export function Bar({ value, marker, tone = 'cobalt', label, onDark }: { value: number; marker?: number; tone?: 'cobalt' | 'clear' | 'risk' | 'mute'; label: string; onDark?: boolean }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className={cx('relative h-3 w-full rounded-full', onDark ? 'bg-white/15' : 'bg-ink/10')} role="progressbar" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cx('h-3 rounded-full transition-[width] duration-500', tone === 'cobalt' && 'bg-cobalt', tone === 'clear' && 'bg-clear', tone === 'risk' && 'bg-risk', tone === 'mute' && 'bg-ink-mute')} style={{ width: `${v}%` }} />
      {marker !== undefined && <div className={cx('absolute -top-1 h-5 w-[3px] rounded', onDark ? 'bg-white' : 'bg-ink')} style={{ left: `calc(${Math.min(100, marker)}% - 1px)` }} aria-hidden />}
    </div>
  );
}
