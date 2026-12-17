'use client';
import { useEffect, useMemo, useState } from 'react';
import { Search, Settings, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { Button, ButtonLink, cx } from '@/components/demo-ui';
import { api } from '@/lib/api';
import { errText } from '@/components/community';
import { daysLeft, isClosed, JB_COPY, JbCertChip, JbEmpty, JbError, JbJobList, JbProviderBanner, JbShell, JbSkeleton, Job, JobProfile, JOBS_POLICY } from '@/components/jobs';

interface List { items: Job[]; total: number; consent?: boolean; regions: string[]; employment: string[]; experience: Record<string, string> }
const TABS = [['fit', '내 자격증 맞춤'], ['planned', '취득 예정'], ['junior', '신입·주니어'], ['region', '지역별'], ['urgent', '마감 임박']] as const;
type TabId = (typeof TABS)[number][0];

export default function Jobs() {
  const { me, ready } = useAuth();
  const [tab, setTab] = useState<TabId>('fit');
  const [q, setQ] = useState(''); const [applied, setApplied] = useState('');
  const [region, setRegion] = useState(''); const [showClosed, setShowClosed] = useState(false);
  const [focusCert, setFocusCert] = useState('');
  useEffect(() => { const c = new URLSearchParams(window.location.search).get('cert'); if (c) setFocusCert(c); }, []);
  const path = useMemo(() => {
    if (!ready) return null;
    const p = new URLSearchParams({ includeClosed: 'true', sort: 'recent' });
    if (applied) p.set('q', applied); if (focusCert) p.set('certId', focusCert);
    return `/jobs?${p}`;
  }, [applied, focusCert, ready]);
  const { data, error, loading, reload, setData } = useApi<List>(path);
  const prof = useApi<JobProfile>(me ? '/me/job-profile' : null);
  const certs = prof.data?.certs ?? [];
  const owned = certs.filter((c) => c.status !== 'PREPARING'), prep = certs.filter((c) => c.status === 'PREPARING');
  const mine = useMemo(() => new Set(certs.map((c) => c.certId)), [certs]);
  const regionSel = region || prof.data?.regions[0] || '서울';
  const focusName = focusCert && data ? [...data.items.flatMap((j) => [...j.requiredCerts, ...j.preferredCerts])].find((c) => c.id === focusCert)?.name ?? certs.find((c) => c.certId === focusCert)?.name : '';

  const rows = useMemo(() => {
    const all = data?.items ?? [];
    let list: Job[];
    if (tab === 'fit') list = focusCert ? all : all.filter((j) => j.match?.certHit || j.match?.relKeyword);
    else if (tab === 'planned') list = all.filter((j) => j.match?.certHit?.status === 'PREPARING');
    else if (tab === 'junior') list = all.filter((j) => j.experience !== 'EXP');
    else if (tab === 'region') list = all.filter((j) => j.region === regionSel);
    else list = all.filter((j) => { const d = daysLeft(j.expiresAt); return d !== null && d >= 0 && d <= 7; });
    const open = list.filter((j) => !isClosed(j)), closed = list.filter(isClosed);
    if (tab === 'urgent') open.sort((a, b) => (daysLeft(a.expiresAt) ?? 0) - (daysLeft(b.expiresAt) ?? 0));
    else open.sort((a, b) => (b.match?.score ?? 0) - (a.match?.score ?? 0));
    return { open, closed };
  }, [data, tab, regionSel, focusCert]);
  const onSaved = (id: string, saved: boolean) => data && setData({ ...data, items: data.items.map((j) => (j.id === id ? { ...j, saved } : j)) });
  const gated = (tab === 'fit' || tab === 'planned') && !me && !focusCert;
  const needConsent = !!me && data?.consent === false && (tab === 'fit' || tab === 'planned');
  const [agreeing, setAgreeing] = useState(false); const [agreeErr, setAgreeErr] = useState('');
  const agree = async () => {
    setAgreeing(true); setAgreeErr('');
    try { await api('/me/job-settings/consent', { method: 'PUT', json: { agreed: true, source: 'GATE' } }); reload(); }
    catch (e) { setAgreeErr(errText(e)); } finally { setAgreeing(false); }
  };
  const tabLabel = TABS.find((t) => t[0] === tab)![1];
  const p = prof.data;

  return (
    <JbShell>
      <section className="jb-hero">
        <p className="rf-eyebrow">{JB_COPY.slogan}</p>
        <h1 className="jb-hero-title">{JB_COPY.title}</h1>
        <p className="jb-hero-desc">{JB_COPY.sub}</p>
        <form className="jb-search" role="search" onSubmit={(e) => { e.preventDefault(); setApplied(q.trim()); }}>
          <label className="jb-sr" htmlFor="jb-q">자격증·직무 키워드 검색</label>
          <input id="jb-q" className="jb-search-input" placeholder="자격증·직무 키워드 (예: 전기기사, 시설관리)" value={q} maxLength={50} onChange={(e) => setQ(e.target.value)} enterKeyHint="search" />
          <button type="submit" className="jb-search-btn"><Search size={18} aria-hidden />검색</button>
        </form>
        <div className="jb-quick">
          {certs.slice(0, 4).map((c) => <button key={c.certId} type="button" onClick={() => { setQ(c.name); setApplied(c.name); }}>#{c.name}</button>)}
          {applied && <button type="button" className="is-clear" onClick={() => { setQ(''); setApplied(''); }}>검색 초기화 ×</button>}
        </div>
        <p className="jb-hero-mod">{JB_COPY.module}</p>
      </section>

      {me && (
        <section className="jb-profile" aria-label="내 취업 프로필">
          <div><p className="jb-label">보유 자격증</p><div className="jb-chips">{owned.length ? owned.map((c) => <JbCertChip key={c.certId} name={c.name} status={c.status} />) : <span className="rf-fine">아직 없어요 · 합격 인증 후 증빙 검증으로 표시돼요</span>}</div></div>
          <div><p className="jb-label">준비 중 자격증</p><div className="jb-chips">{prep.length ? prep.map((c) => <JbCertChip key={c.certId} name={c.name} status={c.status} />) : <span className="rf-fine">참여 중인 챌린지가 없어요</span>}</div></div>
          <div><p className="jb-label">희망 조건</p>
            <p className="jb-profile-txt">{p ? [p.regions.join('·') || '지역 무관', p.roles.slice(0, 2).join('·') || '직무 미정', (p.experience && p.options.experience[p.experience]) || '경력무관', p.employment.join('·') || '고용형태 무관'].join(' / ') : '–'}</p></div>
          <ButtonLink href="/jobs/settings" size="sm" variant="outline" className="jb-profile-edit"><Settings size={15} aria-hidden />희망정보 수정</ButtonLink>
        </section>
      )}

      {data && <JbProviderBanner items={data.items} />}

      <div className="jb-tabs" role="tablist" aria-label="채용공고 필터">
        {TABS.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={cx('jb-tab', tab === id && 'is-on')} onClick={() => setTab(id)}>{label}</button>)}
      </div>
      {tab === 'region' && data && (
        <div className="jb-region" role="radiogroup" aria-label="근무 지역">
          {data.regions.map((r) => <button key={r} type="button" role="radio" aria-checked={regionSel === r} className={cx('jb-rchip', regionSel === r && 'is-on')} onClick={() => setRegion(r)}>{r}</button>)}
        </div>
      )}
      {focusCert && (
        <div className="jb-focus"><span>{focusName || '선택한 자격증'} 관련 공고만 보는 중</span><button type="button" onClick={() => { setFocusCert(''); window.history.replaceState(null, '', '/jobs'); }}>전체 보기 ×</button></div>
      )}

      <section aria-label={`${tabLabel} 공고`}>
        {gated ? (
          <div className="jb-gate rounded-2xl bg-surface">
            <span className="rf-gate-ic"><ShieldCheck size={20} aria-hidden /></span>
            <h2 className="rf-h2">로그인하면 내 자격증 기준으로 공고를 골라드려요</h2>
            <p className="rf-muted">챌린지 참여·합격 인증 기록, 본인 신고 자격증, 희망 직무·지역·경력·고용형태를 PLIT 안에서 추천 계산에만 사용해요. 기업이나 외부 채용사이트에는 전달하지 않아요.</p>
            <div className="flex flex-wrap gap-2"><ButtonLink href="/login?next=/jobs">로그인하고 맞춤 공고 보기</ButtonLink><button type="button" className="rounded-xl border border-ink-line px-4 text-sm font-semibold" onClick={() => setTab('junior')}>신입·주니어 공고 보기</button></div>
            <p className="rf-fine">로그인하지 않아도 키워드 검색·신입/지역/마감 임박 목록은 볼 수 있어요.</p>
          </div>
        ) : needConsent ? (
          <div className="jb-gate rounded-2xl bg-surface">
            <span className="rf-gate-ic"><ShieldCheck size={20} aria-hidden /></span>
            <h2 className="rf-h2">맞춤 추천을 켜면 내 자격증 기준으로 공고를 골라드려요</h2>
            <p className="rf-muted">챌린지 참여·합격 인증 기록, 본인 신고 자격증, 희망 직무·지역·경력·고용형태를 PLIT 안에서 추천 계산에만 사용해요. 기업이나 외부 채용사이트에는 전달하지 않아요.</p>
            <div className="flex flex-wrap gap-2"><Button disabled={agreeing} onClick={agree}>취업 추천 기능 동의하고 보기</Button><ButtonLink href="/jobs/settings" variant="outline">동의 내용 자세히 보기</ButtonLink></div>
            {agreeErr && <p className="rf-fine text-red-600" role="alert">{agreeErr}</p>}
            <p className="rf-fine">동의하지 않아도 키워드 검색·신입/지역/마감 임박 목록은 볼 수 있어요. 동의는 취업 희망정보에서 언제든 철회할 수 있어요.</p>
          </div>
        ) : loading && !data ? <JbSkeleton /> : error ? <JbError message={error.message} onRetry={reload} /> : (
          <>
            {rows.open.length ? <JbJobList items={rows.open} mine={mine} onChange={onSaved} /> : (
              <JbEmpty
                title={applied ? `「${applied}」에 맞는 공고가 없어요` : tab === 'planned' ? '준비 중인 자격증과 관련된 공고가 아직 없어요' : tab === 'fit' && !certs.length ? '등록된 자격증이 없어 맞춤 공고를 고를 수 없어요' : '조건에 맞는 공고가 없어요'}
                desc={applied ? '다른 자격증 이름이나 직무 키워드로 검색해 보세요.' : tab === 'fit' && !certs.length ? '챌린지에 참여하거나 취업 희망정보에서 보유 자격증을 본인 신고해 보세요.' : '희망 지역·직무를 넓히거나 다른 탭을 확인해 보세요.'}
                action={<ButtonLink href="/jobs/settings" variant="outline" size="sm">희망정보 수정</ButtonLink>} />
            )}
            {rows.closed.length > 0 && (
              <div className="jb-closed-wrap">
                <button type="button" className="jb-closed-toggle" aria-expanded={showClosed} onClick={() => setShowClosed((v) => !v)}>마감된 공고 {rows.closed.length}건 {showClosed ? '숨기기' : '보기'}</button>
                {showClosed && <JbJobList items={rows.closed} mine={mine} onChange={onSaved} />}
              </div>
            )}
          </>
        )}
      </section>
      <p className="jb-policy">{JOBS_POLICY}</p>
    </JbShell>
  );
}
