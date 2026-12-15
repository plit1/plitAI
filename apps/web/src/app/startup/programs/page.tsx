'use client';
import { useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { Button, cx } from '@/components/demo-ui';
import { indName, Meta, Program, SProfile, SuDemoBanner, SuEmpty, SuError, SuLoading, SuProgramCard, SuShell, useSaveProgram } from '@/components/startup';

type Scope = 'mine' | 'all' | 'saved';

function Programs() {
  const { me } = useAuth();
  const qs = useSearchParams();
  const meta = useApi<Meta>('/startup/meta');
  const prof = useApi<SProfile>(me ? '/me/startup-profile' : null);
  const m = meta.data;
  const [q, setQ] = useState(''); const [applied, setApplied] = useState('');
  const [type, setType] = useState(qs.get('type') ?? 'ALL');
  const [scope, setScope] = useState<Scope>('mine');
  const [sort, setSort] = useState<'fit' | 'deadline'>('fit');
  const [showClosed, setShowClosed] = useState(false);
  const p = prof.data;
  const sc: Scope = me ? scope : 'all';
  const path = useMemo(() => {
    if (sc === 'saved') return '/me/startup/saved';
    const s = new URLSearchParams({ sort: me && sort === 'fit' ? 'match' : 'deadline', includeClosed: 'true' });
    if (applied) s.set('q', applied);
    if (type !== 'ALL') s.set('type', type);
    if (sc === 'mine' && p) { if (p.sido) s.set('region', p.sido); if (p.effectiveIndustry) s.set('industry', p.effectiveIndustry); }
    return `/startup/programs?${s}`;
  }, [sc, me, sort, applied, type, p]);
  const waitProfile = !!me && sc === 'mine' && !p && !prof.error;
  const list = useApi<{ items: Program[] } | Program[]>(waitProfile ? null : path);
  const { toggle, err } = useSaveProgram('/startup/programs');
  const all = useMemo(() => {
    const d = list.data; let rows = d ? (Array.isArray(d) ? d : d.items) : [];
    if (sc === 'saved') rows = rows.filter((x) => (type === 'ALL' || x.supportType === type) && (!applied || `${x.title} ${x.agency}`.toLowerCase().includes(applied.toLowerCase())));
    return rows;
  }, [list.data, sc, type, applied]);
  const open = all.filter((x) => x.life !== 'EXPIRED' && x.life !== 'HIDDEN');
  const closed = all.filter((x) => x.life === 'EXPIRED' || x.life === 'HIDDEN');
  const onToggle = (x: Program) => toggle(x, (saved) => {
    const d = list.data; if (!d) return;
    const upd = (r: Program[]) => (sc === 'saved' && !saved ? r.filter((y) => y.id !== x.id) : r.map((y) => (y.id === x.id ? { ...y, saved } : y)));
    list.setData(Array.isArray(d) ? upd(d) : { ...d, items: upd(d.items) });
  });
  const mineLabel = p && (p.sido || p.effectiveIndustry) ? `내 조건 (${[p.sido, p.effectiveIndustry && indName(m, p.effectiveIndustry)].filter(Boolean).join('·')})` : '내 조건';
  const seg = <T extends string>(label: string, value: T, set: (v: T) => void, opts: [T, string][]) => (
    <div className="rf-seg" role="radiogroup" aria-label={label}>
      {opts.map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={value === v} className={cx('rf-seg-btn', value === v && 'is-on')} onClick={() => set(v)}>{l}</button>)}
    </div>
  );

  return (
    <SuShell>
      <h1 className="jb-h1 jb-page-title">지원사업</h1>
      <p className="rf-muted">운영자가 원문 공고를 확인해 등록한 지원사업을 한 목록으로 모아요. 마감된 공고는 따로 보여드려요.</p>
      <form className="su-search" role="search" onSubmit={(e) => { e.preventDefault(); setApplied(q.trim()); }}>
        <label className="jb-sr" htmlFor="su-q">지원사업 검색</label>
        <input id="su-q" className="rf-input" placeholder="공고명·기관·지원 내용 (예: 컨설팅, 임차료)" value={q} maxLength={50} onChange={(e) => setQ(e.target.value)} enterKeyHint="search" />
        <Button type="submit"><Search size={16} aria-hidden />검색</Button>
        {applied && <Button variant="ghost" onClick={() => { setQ(''); setApplied(''); }}>초기화</Button>}
      </form>
      {m && (
        <div className="jb-tabs" role="tablist" aria-label="지원 유형">
          {[['ALL', '전체'], ...Object.entries(m.supportTypes).map(([k, v]) => [k, v.label])].map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={type === id} className={cx('jb-tab', type === id && 'is-on')} onClick={() => setType(id)}>{label}</button>
          ))}
        </div>
      )}
      {me && (
        <div className="su-filters">
          {seg<Scope>('범위', scope, setScope, [['mine', mineLabel], ['all', '전체 공고'], ['saved', '관심 공고']])}
          {sc !== 'saved' && seg<'fit' | 'deadline'>('정렬', sort, setSort, [['fit', '적합도순'], ['deadline', '마감 임박순']])}
        </div>
      )}
      {m && type !== 'ALL' && m.supportTypes[type] && <p className="rf-fine">{m.supportTypes[type].label}: {m.supportTypes[type].desc}</p>}
      <SuDemoBanner items={all} />
      {list.loading || waitProfile ? <SuLoading /> : list.error ? <SuError message={list.error.message} onRetry={list.reload} /> : (
        <>
          {open.length ? (
            <div className="jb-grid su-grid">{open.map((x) => <SuProgramCard key={x.id} p={x} meta={m} onToggle={me ? onToggle : undefined} />)}</div>
          ) : (
            <SuEmpty
              title={sc === 'saved' ? '관심 공고가 없어요' : applied ? `「${applied}」에 맞는 공고가 없어요` : '조건에 맞는 공고가 없어요'}
              desc={sc === 'saved' ? '공고 카드의 저장 버튼으로 관심 공고를 모아 보세요.' : '검색어를 바꾸거나 범위를 ‘전체 공고’로 넓혀 보세요.'}
              action={sc !== 'all' && me ? <Button size="sm" variant="outline" onClick={() => setScope('all')}>전체 공고 보기</Button> : null}
            />
          )}
          {closed.length > 0 && (
            <div className="jb-closed-wrap">
              <button type="button" className="jb-closed-toggle" aria-expanded={showClosed} onClick={() => setShowClosed((v) => !v)}>마감된 공고 {closed.length}건 {showClosed ? '숨기기' : '보기'}</button>
              {showClosed && <div className="jb-grid su-grid">{closed.map((x) => <SuProgramCard key={x.id} p={x} meta={m} onToggle={me ? onToggle : undefined} />)}</div>}
            </div>
          )}
        </>
      )}
      {err && <p className="rf-msg is-err" role="alert">{err}</p>}
      <p className="jb-policy">적합도는 업종·지역·단계 기준의 참고 정보예요. 실제 선정이나 지원자격을 보장하지 않아요. 신청은 각 기관의 공식 공고 페이지에서 진행돼요.</p>
    </SuShell>
  );
}

export default function Page() { return <Suspense fallback={<SuShell><SuLoading /></SuShell>}><Programs /></Suspense>; }
