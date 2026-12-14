'use client';

export const Spinner = ({ label = '불러오는 중' }: { label?: string }) => (
  <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-ink-mute">
    <span className="h-4 w-4 animate-spin rounded-full border-2 border-cobalt border-t-transparent" aria-hidden />{label}…
  </div>
);
export const ErrorBox = ({ message, onRetry }: { message: string; onRetry?: () => void }) => (
  <div role="alert" className="card flex items-center justify-between gap-3 border-risk/30 bg-risk-tint p-4 text-sm text-risk">
    <span>{message}</span>{onRetry && <button className="font-semibold underline" onClick={onRetry}>다시 시도</button>}
  </div>
);
export const Badge = ({ children, tone = 'cobalt' }: { children: React.ReactNode; tone?: 'cobalt' | 'clear' | 'gold' | 'mint' | 'risk' | 'mute' }) => {
  const m = { cobalt: 'bg-cobalt-tint text-cobalt', clear: 'bg-clear-tint text-clear-deep', gold: 'bg-gold-tint text-gold', mint: 'bg-mint-tint text-mint', risk: 'bg-risk-tint text-risk', mute: 'bg-ink-line/50 text-ink-soft' };
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${m[tone]}`}>{children}</span>;
};
export const FIELD_LABEL: Record<string, string> = { care: '돌봄·건강', beauty: '뷰티', food: '카페·푸드', life: '라이프', office: '사무·IT', edu: '교육', biz: '비즈니스', lang: '어학' };

/** 오픈런 상태 라벨 */
export const OR_STATUS: Record<string, [string, 'cobalt' | 'clear' | 'gold' | 'mint' | 'risk' | 'mute']> = {
  PENDING_REVIEW: ['검토 대기', 'mute'], COLLECTING: ['모집 중', 'cobalt'], THRESHOLD_REACHED: ['목표 달성 · 개설 심사 대기', 'clear'],
  UNDER_REVIEW: ['개설 검토 중', 'gold'], OPENED: ['개설됨', 'mint'], REJECTED: ['반려', 'risk'],
};

/** 접수·모집 상태 (취업 공고·창업 지원사업 공용) */
export const LIFE: Record<string, [string, 'cobalt' | 'clear' | 'gold' | 'mint' | 'risk' | 'mute']> = {
  OPEN: ['모집 중', 'clear'], ACTIVE: ['모집 중', 'clear'], ARCHIVED: ['보관', 'mute'], ALWAYS: ['상시 모집', 'cobalt'], CLOSING_SOON: ['마감 임박', 'gold'], UPCOMING: ['접수 예정', 'cobalt'], EXPIRED: ['마감', 'mute'], HIDDEN: ['숨김', 'mute'],
};
export const MATCH: Record<string, [string, 'cobalt' | 'clear' | 'gold' | 'mint' | 'risk' | 'mute']> = { HIGH: ['맞춤도 높음', 'clear'], MID: ['맞춤도 보통', 'cobalt'], LOW: ['맞춤도 낮음', 'mute'], CLOSED: ['마감', 'mute'] };
export const Chip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" aria-pressed={on} onClick={onClick} className={`rounded-full border px-3 py-1 text-xs font-semibold ${on ? 'border-cobalt bg-cobalt text-white' : 'border-ink-line bg-surface text-ink-soft'}`}>{children}</button>
);
