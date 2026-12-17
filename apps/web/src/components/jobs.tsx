'use client';
/** 취업하기 (데모 v3.0 Jb* 화면) 공용 부품 — 서버 /jobs 데이터만 사용 */
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useEffect, useState } from 'react';
import { Bookmark, Briefcase, Clock, ExternalLink, MapPin, ShieldCheck } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { toast } from '@/lib/toast';
import { RfPill, Tone } from './booster';
import { ButtonLink, cx } from './demo-ui';
import { errText } from './community';

export type CertStatus = 'VERIFIED' | 'CLAIMED' | 'PREPARING';
export interface MyCert { certId: string; name: string; status: CertStatus }
export interface JobMatch { score: number; level: 'HIGH' | 'MID' | 'LOW' | 'CLOSED'; reasons: string[]; certHit?: { certId: string; kind: 'required' | 'preferred'; status: CertStatus } | null; relKeyword?: string | null }
export interface Job {
  id: string; provider: string; isDemo: boolean; companyName: string; title: string; workLocation: string; region: string; employmentType: string; experience: string; experienceLabel: string;
  education: string | null; salary: string | null; requiredCerts: { id: string; name: string }[]; preferredCerts: { id: string; name: string }[]; categories: string[];
  postedAt: string; expiresAt: string | null; life: string; originalUrl: string | null; fetchedAt: string; match?: JobMatch; saved?: boolean; consent?: boolean;
}
export interface JobProfile {
  regions: string[]; roles: string[]; experience: string | null; employment: string[]; certs: MyCert[];
  options: { regions: string[]; employment: string[]; experience: Record<string, string> };
}

export const JB_COPY = { module: 'PLIT JOB MATCH', title: '내 자격증으로 취업하기', slogan: '자격증 취득부터 취업까지', sub: '내가 준비한 자격증으로 새로운 기회를 찾아보세요.' };
export const JB_LEVEL: Record<string, { label: string; tone: Tone }> = {
  HIGH: { label: '맞춤도 높음', tone: 'clear' }, MID: { label: '맞춤도 보통', tone: 'cobalt' }, LOW: { label: '참고 공고', tone: 'mute' }, CLOSED: { label: '마감', tone: 'mute' },
};
export const JB_CERT_STATUS: Record<CertStatus, { label: string; desc: string }> = {
  PREPARING: { label: '준비 중', desc: '챌린지에 참여해 준비 중인 자격증' },
  CLAIMED: { label: '본인 신고', desc: '직접 입력한 자격증 · 공식 검증 전' },
  VERIFIED: { label: '증빙 검증', desc: 'PLIT 합격 인증(수험번호·증빙)으로 확인된 자격증' },
};
export const JB_PROVIDER: Record<string, string> = { ADMIN: 'PLIT 운영 등록', DEMO: 'PLIT 데모 공고', WORK24: '고용24', SARAMIN: '사람인' };
export const JOBS_POLICY = '추천 사유와 맞춤도는 자격증·직무 키워드 기준의 참고 정보이며, 합격 가능성이나 개별 공고의 필수 자격요건·법정 선임요건 충족을 보증하지 않아요. 지원 전 원본 공고를 꼭 확인하세요.';

const KST = (d: Date) => Date.parse(new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 10));
export const daysLeft = (iso: string | null) => (iso ? Math.round((KST(new Date(iso)) - KST(new Date())) / 86400000) : null);
export const ddayLabel = (iso: string | null) => { const d = daysLeft(iso); return d === null ? '상시' : d < 0 ? '마감' : d === 0 ? '오늘 마감' : `D-${d}`; };
export const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('ko-KR') : '미제공');
export const fmtAt = (iso: string | null) => (iso ? new Date(iso).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '–');
export const isClosed = (j: Pick<Job, 'life'>) => j.life === 'EXPIRED' || j.life === 'ARCHIVED';

/** 원본 공고 열기 — 데모 공고·원문 없는 공고는 안내만 */
export function openOriginal(j: Pick<Job, 'isDemo' | 'originalUrl'>) {
  if (j.isDemo || !j.originalUrl) { toast({ tone: 'info', title: '데모 공고는 원본 링크가 없어요', body: '가상 기업의 시연용 공고라 실제 채용사이트로 이동하지 않아요.' }); return; }
  window.open(j.originalUrl, '_blank', 'noopener,noreferrer');
}

/** 관심공고 저장·해제 (로그인 필요) */
export function useSaveJob() {
  const { me, whenReady } = useAuth(); const router = useRouter(); const path = usePathname();
  return async (j: Pick<Job, 'id' | 'saved'>) => {
    if (!(me ?? (await whenReady()))) { router.push(`/login?next=${encodeURIComponent(path)}`); return null; }
    try { const r = await api<{ saved: boolean }>(`/jobs/${j.id}/save`, { method: j.saved ? 'DELETE' : 'PUT' }); return r.saved; }
    catch (e) { toast({ tone: 'error', title: errText(e, '관심공고를 저장하지 못했어요.') }); return null; }
  };
}

export function JbSubNav() {
  const path = usePathname(); const { me } = useAuth();
  const [count, setCount] = useState(0);
  useEffect(() => { if (me) api<unknown[]>('/me/jobs/saved').then((r) => setCount(r.length)).catch(() => {}); }, [me, path]);
  const items: [string, string][] = [['/jobs', '추천 공고'], ['/jobs/saved', `관심공고${count ? ` ${count}` : ''}`], ['/jobs/settings', '취업 희망정보']];
  return (
    <nav className="jb-subnav" aria-label="취업하기 메뉴">
      {items.map(([to, label]) => <Link key={to} href={to} className={cx('jb-subnav-item', path === to && 'is-on')} aria-current={path === to ? 'page' : undefined}>{label}</Link>)}
    </nav>
  );
}
export const JbShell = ({ children }: { children: ReactNode }) => <div className="jb-page"><JbSubNav />{children}</div>;

/** 공고 출처 안내 — 서버 공고에 데모 공고가 섞여 있으면 표시 */
export function JbProviderBanner({ items }: { items: Pick<Job, 'isDemo' | 'fetchedAt'>[] }) {
  const demo = items.some((j) => j.isDemo);
  const latest = items.reduce<string | null>((a, j) => (!a || j.fetchedAt > a ? j.fetchedAt : a), null);
  return (
    <div className={cx('jb-banner', demo && 'is-demo')} role="note">
      <ShieldCheck size={18} aria-hidden />
      <div className="rf-grow">
        {demo
          ? <><strong>데모 공고 포함</strong><span> &lsquo;데모 공고&rsquo; 표시가 있는 공고는 가상 기업의 시연용 공고예요. 고용24 등 공식 API 연동은 승인 후 연결돼요.</span></>
          : <><strong>PLIT 운영 등록 공고</strong><span> 운영팀이 원문 링크를 확인해 등록한 공고예요. 고용24 등 공식 API 연동은 승인 후 연결돼요.</span></>}
        {latest && <span className="jb-fine-inline"> · 데이터 갱신 {fmtAt(latest)}</span>}
      </div>
      {demo && <RfPill tone="gold">DEMO</RfPill>}
    </div>
  );
}

export function JbEmpty({ title, desc, action }: { title: ReactNode; desc?: ReactNode; action?: ReactNode }) {
  return (
    <div className="jb-empty">
      <span className="jb-empty-ic"><Briefcase size={22} aria-hidden /></span>
      <p className="jb-empty-t">{title}</p>
      {desc && <p className="rf-muted">{desc}</p>}
      {action}
    </div>
  );
}
export const JbSkeleton = () => <div className="jb-skel-list grid gap-3" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="jb-skel" />)}</div>;
export function JbError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="jb-error" role="alert">
      <div className="rf-grow"><strong>채용공고를 불러오지 못했어요</strong><p>{message} 저장한 관심공고는 계속 볼 수 있어요.</p></div>
      <div className="rf-row flex gap-2">
        <button type="button" className="rounded-xl border border-ink-line px-3 py-2 text-sm font-semibold" onClick={onRetry}>다시 시도</button>
        <ButtonLink href="/jobs/saved" size="sm" variant="ghost">관심공고 보기</ButtonLink>
      </div>
    </div>
  );
}

export function JbCertChip({ name, status }: { name: string; status?: CertStatus }) {
  return <span className={cx('jb-cert is-mine', status && `is-${status.toLowerCase()}`)}>{name}{status && <small>{JB_CERT_STATUS[status].label}</small>}</span>;
}

export function JbJobCard({ j, mine, onSaved }: { j: Job; mine: Set<string>; onSaved: (saved: boolean) => void }) {
  const save = useSaveJob();
  const closed = isClosed(j);
  const lv = j.match ? JB_LEVEL[j.match.level] : null;
  const to = `/jobs/${encodeURIComponent(j.id)}`;
  return (
    <article className={cx('jb-card', closed && 'is-closed')} data-testid="job-card">
      <div className="jb-card-top">
        {j.isDemo && <RfPill tone="gold">데모 공고</RfPill>}
        {lv && <RfPill tone={lv.tone}>{lv.label}</RfPill>}
        <span className={cx('jb-dday', j.life === 'CLOSING_SOON' && 'is-urgent', closed && 'is-closed')}><Clock size={14} aria-hidden />{ddayLabel(j.expiresAt)}</span>
        <button type="button" className={cx('jb-save', j.saved && 'is-on')} aria-pressed={!!j.saved} aria-label={j.saved ? '관심공고 해제' : '관심공고 저장'}
          onClick={async () => { const r = await save(j); if (r !== null) onSaved(r); }}>
          <Bookmark size={18} aria-hidden />
        </button>
      </div>
      <p className="jb-co">{j.companyName}{j.isDemo && <span className="jb-fine-inline"> · 가상 기업</span>}</p>
      <Link href={to} className="jb-title">{j.title}</Link>
      <p className="jb-meta"><MapPin size={14} aria-hidden />{j.workLocation} · {j.employmentType} · {j.experienceLabel || '미제공'}</p>
      {j.requiredCerts.length + j.preferredCerts.length > 0 && (
        <div className="jb-certs">
          {j.requiredCerts.map((c) => <span key={`r${c.id}`} className={cx('jb-req', mine.has(c.id) && 'is-mine')}>필수 {c.name}</span>)}
          {j.preferredCerts.map((c) => <span key={`p${c.id}`} className={cx('jb-pref', mine.has(c.id) && 'is-mine')}>우대 {c.name}</span>)}
        </div>
      )}
      {j.match && j.match.reasons.length > 0 && <ul className="jb-reasons">{j.match.reasons.slice(0, 2).map((r) => <li key={r}>{r}</li>)}</ul>}
      <div className="jb-card-foot">
        <span className="jb-fine-inline">마감 {fmtDate(j.expiresAt)} · 출처 {JB_PROVIDER[j.provider] ?? j.provider}</span>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={to} size="sm" variant="outline">상세보기</ButtonLink>
          <button type="button" disabled={closed} onClick={() => openOriginal(j)}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3 text-sm font-semibold text-ink-soft hover:text-ink disabled:opacity-50">
            <ExternalLink size={15} aria-hidden />{j.isDemo ? '원본 (데모)' : '원본 보기'}
          </button>
        </div>
      </div>
    </article>
  );
}

/** 목록 — 저장 상태를 목록 안에서 갱신 */
export function JbJobList({ items, mine, onChange }: { items: Job[]; mine: Set<string>; onChange: (id: string, saved: boolean) => void }) {
  return <div className="jb-grid">{items.map((j) => <JbJobCard key={j.id} j={j} mine={mine} onSaved={(s) => onChange(j.id, s)} />)}</div>;
}
