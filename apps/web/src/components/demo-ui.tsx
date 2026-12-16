/**
 * 데모 v3.0 공통 화면 부품 — 데모의 ne(버튼)·ae(링크 버튼)·vt(태그)·Dn(빈 화면)·xf(칩)·H0(난이도)·Je(카드)와 같은 모양.
 * 데모 클래스 문자열을 그대로 쓴다. 바꿀 때는 데모 기준과 함께.
 */
import Link from 'next/link';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

type Variant = 'primary' | 'clear' | 'dark' | 'outline' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';
const VARIANT: Record<Variant, string> = {
  primary: 'bg-cobalt text-white hover:bg-cobalt-deep disabled:bg-ink-line disabled:text-ink-mute',
  clear: 'bg-clear text-night hover:brightness-95 disabled:bg-ink-line disabled:text-ink-mute',
  dark: 'bg-night text-white hover:bg-black disabled:bg-ink-line disabled:text-ink-mute',
  ghost: 'bg-transparent text-ink-soft hover:bg-ink/5 disabled:text-ink-mute',
  outline: 'bg-surface text-ink border border-ink-line hover:border-ink-mute disabled:text-ink-mute',
  danger: 'bg-risk text-white hover:brightness-95 disabled:bg-ink-line disabled:text-ink-mute',
};
const SIZE: Record<Size, string> = { sm: 'min-h-[40px] px-3 text-sm', md: 'min-h-[44px] px-4 text-[15px]', lg: 'min-h-[54px] px-6 text-base' };
const BTN = 'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition';

export function Button({ variant = 'primary', size = 'md', className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button type="button" className={cx(BTN, 'disabled:cursor-not-allowed', SIZE[size], VARIANT[variant], className)} {...rest}>{children}</button>;
}
export function ButtonLink({ href, variant = 'primary', size = 'md', className, children, prefetch }: { href: string; variant?: Variant; size?: Size; className?: string; children: ReactNode; prefetch?: boolean }) {
  return <Link href={href} prefetch={prefetch} className={cx(BTN, SIZE[size], VARIANT[variant], className)}>{children}</Link>;
}

const TAG = { solid: 'bg-cobalt text-white', cobalt: 'bg-cobalt-tint text-cobalt', clear: 'bg-clear text-night', risk: 'bg-risk-tint text-risk', gold: 'bg-gold-tint text-gold', mute: 'bg-ink/5 text-ink-soft', dark: 'bg-night text-white' };
export type TagTone = keyof typeof TAG;
export function Tag({ tone = 'mute', className, children }: { tone?: TagTone; className?: string; children: ReactNode }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold', TAG[tone], className)}>{children}</span>;
}
export const PlanTag = ({ plan }: { plan: string }) => (plan === 'PREMIUM' ? <Tag tone="dark">플릿 부스터 패스</Tag> : <Tag tone="cobalt">플릿런</Tag>);

export function Empty({ icon, title, desc, action }: { icon?: ReactNode; title: ReactNode; desc?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl bg-surface px-6 py-12 text-center">
      {icon && <div className="mb-3 text-ink-mute">{icon}</div>}
      <p className="font-bold">{title}</p>
      {desc && <p className="mt-1 max-w-sm text-sm text-ink-soft">{desc}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cx('min-h-[40px] shrink-0 rounded-full px-4 text-sm font-semibold transition', active ? 'bg-night text-white dark:bg-ink dark:text-paper' : 'bg-surface text-ink-soft hover:text-ink')}>
      {children}
    </button>
  );
}

export function Difficulty({ level }: { level: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`난이도 5단계 중 ${level}`}>
      {[1, 2, 3, 4, 5].map((t) => <span key={t} className={cx('h-1.5 w-3 rounded-full', t <= level ? 'bg-ink' : 'bg-ink/15')} />)}
    </span>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('rounded-2xl bg-surface p-5', className)}>{children}</div>;
}

/** 데모 aa — 시험일 표시 */
export const dLabel = (d: number) => (d > 0 ? `D-${d}` : d === 0 ? 'D-DAY' : '시험 종료');
/** 데모 _n — 포인트 */
export const P = (n: number) => `${n.toLocaleString('ko-KR')}P`;
/** 데모 pf — 분 → 시간 */
export const minText = (m: number) => { const t = Math.max(0, Math.round(m)), h = Math.floor(t / 60), r = t % 60; return h === 0 ? `${r}분` : r === 0 ? `${h}시간` : `${h}시간 ${r}분`; };
export const CHALLENGE_TYPE: Record<string, string> = { exam: '시험형', edu_exam: '교육+시험형', completion: '이수형', score: '점수형' };
export const CATEGORIES = [
  { id: 'all', label: '전체' }, { id: 'care', label: '돌봄·건강' }, { id: 'beauty', label: '뷰티' }, { id: 'food', label: '카페·푸드' }, { id: 'life', label: '라이프' },
  { id: 'office', label: '사무·IT' }, { id: 'edu', label: '교육' }, { id: 'biz', label: '비즈니스' }, { id: 'lang', label: '어학' },
];

/** 화면 제목 (데모 st) */
export function PageHead({ title, desc, back, right }: { title: ReactNode; desc?: ReactNode; back?: { href: string; label: string }; right?: ReactNode }) {
  return (
    <div className="mb-6">
      {back && <Link href={back.href} className="mb-3 inline-flex min-h-[44px] items-center text-sm font-semibold text-ink-soft hover:text-ink">‹ {back.label}</Link>}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          {title && <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>}
          {desc && <p className="mt-2 text-[15px] text-ink-soft">{desc}</p>}
        </div>
        {right}
      </div>
    </div>
  );
}
/** 본문 소제목 (데모 Li) */
export const SectionTitle = ({ children }: { children: ReactNode }) => <h3 className="mb-4 mt-10 text-lg font-bold first:mt-0">{children}</h3>;
/** 큰 숫자 (데모 de) */
export function Num({ value, unit, className, unitClass }: { value: ReactNode; unit?: string; className?: string; unitClass?: string }) {
  return <span className={cx('num font-extrabold leading-none', className)}>{value}{unit && <span className={cx('ml-0.5 font-sans font-bold', unitClass ?? 'text-[0.45em]')}>{unit}</span>}</span>;
}
/** 데모 La — 12월 19일 (금) */
export const dateLabel = (iso: string | Date) => { const t = new Date(iso); const k = new Date(t.getTime() + 9 * 3600000); return `${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일 (${'일월화수목금토'[k.getUTCDay()]})`; };
export const addDays = (iso: string, n: number) => new Date(new Date(iso).getTime() + n * 86400000).toISOString();
export const won = (n: number) => (n === 0 ? '0원' : `${n.toLocaleString('ko-KR')}원`);
/** 데모 bpFmt — 2026.10.18 (KST) */
export const dotDate = (iso: string | Date) => { const k = new Date(new Date(iso).getTime() + 9 * 3600000); return `${k.getUTCFullYear()}.${String(k.getUTCMonth() + 1).padStart(2, '0')}.${String(k.getUTCDate()).padStart(2, '0')}`; };
