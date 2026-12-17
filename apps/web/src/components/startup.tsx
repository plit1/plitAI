'use client';
/** 창업하기 — 데모 v3.0 Su* 부품(SuShell·SuSubNav·SuProgramCard·SuSelect·SuLegal 등)과 같은 모양. 실제 서버 데이터만 쓴다. */
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Bookmark, Clock, ExternalLink, MapPin, ShieldCheck, Store } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ButtonLink, cx } from './demo-ui';
import { RfPill, type Tone } from './booster';

export interface Meta {
  industries: { code: string; name: string; chip: string; checks: string[] }[]; stages: Record<string, { label: string }>; supportTypes: Record<string, { label: string; desc: string }>;
  sido: string[]; sigungu: Record<string, string[]>; sigunguBasis: string; budgets: string[];
  inquiry: { timing: string[]; contact: string[]; consentVersion: string; deliveryNote: string }; roadmap: { id: string; title: string; desc: string; path: string | null }[];
  funds: { sido: string; name: string; url: string }[]; market: { id: string; name: string; url: string; status: string; note: string }[];
  partners: { id: string; category: string; categoryLabel: string; name: string; headline: string; regions: string[]; desc: string; isDemo: boolean }[]; notice: string;
}
export interface Program {
  id: string; provider?: string; isDemo: boolean; title: string; agency: string; region: string; sigungu: string | null; targetStages: string[]; industries: string[];
  supportType: string; supportTypeLabel: string; applyStart: string | null; applyEnd: string | null; daysLeft: number | null; life: string; sourceUrl: string | null; updatedAt?: string;
  match?: { score: number; level: string; reasons: string[] }; saved?: boolean;
}
export interface SProfile {
  industry: string | null; sido: string; sigungu: string; stage: string; budget: string; effectiveIndustry: string | null;
  suggestion: { certId: string; status: string; industry: string; reason: string } | null; certs: { certId: string; name: string; status: string }[];
  roadmap: { id: string; title: string; desc: string; path: string | null; done: boolean }[]; progress: { done: number; total: number };
  fund: { sido: string; name: string; url: string } | null; industryChecks: string[];
}

export const SU_TYPE_TONE: Record<string, Tone> = { GRANT: 'clear', LOAN: 'cobalt', GUARANTEE: 'gold', EDU: 'mute', CONSULT: 'mute' };
export const SU_LEVEL: Record<string, [string, Tone]> = { HIGH: ['적합도 높음', 'clear'], MID: ['적합도 보통', 'cobalt'], LOW: ['참고', 'mute'], CLOSED: ['마감', 'mute'] };
export const SU_LIFE: Record<string, string> = { OPEN: '접수 중', CLOSING_SOON: '마감 임박', UPCOMING: '접수 예정', EXPIRED: '마감', HIDDEN: '숨김' };
export const SU_LEGAL = '관련 업종 안내일 뿐 창업 적법성 인증이 아니에요. 면허·인허가·위생교육·영업신고는 관할 기관에서 확인하세요.';
export const SU_SINBO_HUB = ['신용보증재단중앙회', 'https://www.koreg.or.kr'] as const;
export const CERT_ST: Record<string, string> = { PREPARING: '준비 중', CLAIMED: '본인 신고', VERIFIED: '증빙 검증' };

const kst = (iso: string) => new Date(new Date(iso).getTime() + 9 * 3600000);
export const suFmtDate = (iso: string | null) => { if (!iso) return '미제공'; const k = kst(iso); return `${k.getUTCFullYear()}.${String(k.getUTCMonth() + 1).padStart(2, '0')}.${String(k.getUTCDate()).padStart(2, '0')}`; };
export const suFmtAt = (iso: string) => { const k = kst(iso); return `${suFmtDate(iso)} ${String(k.getUTCHours()).padStart(2, '0')}:${String(k.getUTCMinutes()).padStart(2, '0')}`; };
export function suDday(p: Program) {
  if (p.life === 'EXPIRED' || p.life === 'HIDDEN') return '마감';
  if (p.life === 'UPCOMING' && p.applyStart) return `${Math.max(1, Math.ceil((Date.parse(p.applyStart) - Date.now()) / 86400000))}일 후 접수`;
  if (p.daysLeft === null) return '상시 접수';
  return p.daysLeft === 0 ? '오늘 마감' : `D-${p.daysLeft}`;
}
export const indName = (m: Meta | null | undefined, code: string | null) => (code ? m?.industries.find((i) => i.code === code)?.name ?? code : '업종 미정');

const NAV: [string, string][] = [['/startup', '창업 홈'], ['/startup/programs', '지원사업'], ['/startup/funds', '자금·보증'], ['/startup/market', '상권·점포'], ['/startup/partners', '창업 파트너'], ['/startup/roadmap', '나의 로드맵']];
export function SuSubNav() {
  const path = usePathname();
  return (
    <nav className="jb-subnav" aria-label="창업하기 메뉴">
      {NAV.map(([to, label]) => {
        const on = to === '/startup' ? path === to : path === to || path.startsWith(`${to}/`);
        return <Link key={to} href={to} className={cx('jb-subnav-item', on && 'is-on')} aria-current={on ? 'page' : undefined}>{label}</Link>;
      })}
    </nav>
  );
}
export const SuShell = ({ children }: { children: ReactNode }) => <div className="jb-page su-page"><SuSubNav />{children}</div>;

export function SuEmpty({ title, desc, action }: { title: ReactNode; desc?: ReactNode; action?: ReactNode }) {
  return (
    <div className="jb-empty">
      <span className="jb-empty-ic"><Store size={22} aria-hidden /></span>
      <p className="jb-empty-t">{title}</p>
      {desc && <p className="rf-muted">{desc}</p>}
      {action}
    </div>
  );
}
export function SuLoading() {
  return <div className="jb-skel-list" aria-busy="true" aria-label="불러오는 중">{[0, 1, 2].map((i) => <div key={i} className="jb-skel" />)}</div>;
}
export function SuError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="jb-error" role="alert">
      <div className="rf-grow"><strong>지원사업을 불러오지 못했어요</strong><p>{message}</p></div>
      {onRetry && <div className="rf-row"><button type="button" className="jb-closed-toggle" onClick={onRetry}>다시 시도</button></div>}
    </div>
  );
}
export const SuTypePill = ({ type, label }: { type: string; label: string }) => <RfPill tone={SU_TYPE_TONE[type] ?? 'mute'}>{label}</RfPill>;
export function SuLevelPill({ level }: { level?: string }) { const v = level ? SU_LEVEL[level] : null; return v ? <RfPill tone={v[1]}>{v[0]}</RfPill> : null; }

export function SuSelect({ id, label, value, onChange, options, placeholder, disabled }: { id: string; label: string; value: string; onChange: (v: string) => void; options: (string | [string, string])[]; placeholder?: string; disabled?: boolean }) {
  return (
    <label className="su-field" htmlFor={id}>
      <span className="jb-label">{label}</span>
      <select id={id} className="rf-input su-select" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        {placeholder != null && <option value="">{placeholder}</option>}
        {options.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o} value={o}>{o}</option>))}
      </select>
    </label>
  );
}
export const SuLegal = ({ className }: { className?: string }) => <p className={cx('su-legal', className)}><ShieldCheck size={14} aria-hidden />{SU_LEGAL}</p>;

/** 데모 공고가 섞여 있을 때만 알림 — 실제 연동 전 가상 기관 공고임을 숨기지 않는다 */
export function SuDemoBanner({ items }: { items: Program[] }) {
  if (!items.some((p) => p.isDemo)) return null;
  return (
    <div className="jb-banner is-demo" role="note">
      <ShieldCheck size={18} aria-hidden />
      <div className="rf-grow"><strong>데모 공고 포함 · K-Startup·기업마당 미연결</strong><span> ‘데모 공고’ 표시가 있는 공고는 가상 기관의 시연용 공고예요. 실제 공고는 운영자가 원문 링크와 함께 등록해요.</span></div>
      <RfPill tone="gold">DEMO</RfPill>
    </div>
  );
}

/** 관심 공고 저장 — 로그인 필요, 서버 값으로 확정 */
export function useSaveProgram(next: string) {
  const { me, whenReady } = useAuth(); const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const toggle = async (p: Program, done: (saved: boolean) => void) => {
    setErr(null);
    if (!(me ?? (await whenReady()))) { router.push(`/login?next=${encodeURIComponent(next)}`); return; }
    try { const r = await api<{ saved: boolean }>(`/startup/programs/${p.id}/save`, { method: p.saved ? 'DELETE' : 'PUT' }); done(r.saved); } catch (e) { setErr(e instanceof ApiError ? e.message : '잠시 후 다시 시도해주세요.'); }
  };
  return { toggle, err };
}

export function SuProgramCard({ p, meta, compact, onToggle }: { p: Program; meta?: Meta | null; compact?: boolean; onToggle?: (p: Program) => void }) {
  const closed = p.life === 'EXPIRED' || p.life === 'HIDDEN';
  const to = `/startup/programs/${p.id}`;
  const stages = p.targetStages.map((s) => meta?.stages[s]?.label ?? s).join('·');
  const inds = p.industries.includes('ALL') ? '업종 무관' : p.industries.map((c) => indName(meta, c)).join('·');
  return (
    <article className={cx('jb-card', closed && 'is-closed')} data-testid="program-card">
      <div className="jb-card-top">
        {p.isDemo && <RfPill tone="gold">데모 공고</RfPill>}
        <SuTypePill type={p.supportType} label={p.supportTypeLabel} />
        <SuLevelPill level={p.match?.level} />
        <span className={cx('jb-dday', p.life === 'CLOSING_SOON' && 'is-urgent', closed && 'is-closed')}><Clock size={14} aria-hidden />{suDday(p)}</span>
        {onToggle && (
          <button type="button" className={cx('jb-save', p.saved && 'is-on')} aria-pressed={!!p.saved} aria-label={p.saved ? '관심 공고 해제' : '관심 공고 저장'} onClick={() => onToggle(p)}>
            <Bookmark size={18} aria-hidden fill={p.saved ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>
      <p className="jb-co">{p.agency}{p.isDemo && <span className="jb-fine-inline"> · 가상 기관</span>}</p>
      <Link href={to} className="jb-title">{p.title}</Link>
      <p className="jb-meta"><MapPin size={14} aria-hidden />{p.sigungu ? `${p.region} ${p.sigungu}` : p.region}{stages && ` · ${stages} 단계`} · {inds}</p>
      {!compact && p.match && p.match.reasons.length > 0 && <ul className="jb-reasons">{p.match.reasons.slice(0, 2).map((r) => <li key={r}>{r}</li>)}</ul>}
      <div className="jb-card-foot">
        <span className="jb-fine-inline">마감 {suFmtDate(p.applyEnd)} · {p.isDemo ? 'PLIT 데모 공고' : 'PLIT 운영 등록'}</span>
        <div className="rf-row">
          <ButtonLink href={to} size="sm" variant="outline">상세보기</ButtonLink>
          {p.sourceUrl && !p.isDemo && !closed && (
            <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3 text-sm font-semibold text-ink-soft hover:bg-ink/5">
              <ExternalLink size={15} aria-hidden />원문 보기
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
