'use client';
import { useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import { MapPin } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { Button, cx } from '@/components/demo-ui';
import { RfPill } from '@/components/booster';
import { Meta, SProfile, SuEmpty, SuError, SuLoading, SuShell } from '@/components/startup';

function Partners() {
  const qs = useSearchParams();
  const { me } = useAuth();
  const { data, error, loading, reload } = useApi<Meta>('/startup/meta');
  const prof = useApi<SProfile>(me ? '/me/startup-profile' : null);
  const [cat, setCat] = useState(qs.get('cat') ?? 'ALL');
  const [mine, setMine] = useState(true);
  const sido = prof.data?.sido ?? '';
  const cats = useMemo(() => { const o = new Map<string, string>(); data?.partners.forEach((p) => o.set(p.category, p.categoryLabel)); return [...o]; }, [data]);
  if (loading) return <SuShell><SuLoading /></SuShell>;
  if (error || !data) return <SuShell><SuError message={error?.message ?? '잠시 후 다시 시도해주세요.'} onRetry={reload} /></SuShell>;
  const list = data.partners.filter((p) => (cat === 'ALL' || p.category === cat) && (!mine || !sido || p.regions.includes('전국') || p.regions.includes(sido)));
  return (
    <SuShell>
      <h1 className="jb-h1 jb-page-title">창업 파트너</h1>
      <p className="rf-muted">개업 준비에 필요한 업체를 분야별로 모아 보여드릴 예정이에요.</p>
      <p className="jb-banner is-demo" role="note">
        <span className="rf-grow">아래 업체는 화면 구성을 보여주기 위한 <b>예시</b>예요. 실제 제휴가 확정되면 검증된 파트너로 교체되며, 그 전에는 상담 신청을 받지 않고 개인정보도 업체로 보내지 않아요.</span>
        <RfPill tone="gold">예시</RfPill>
      </p>
      <div className="jb-tabs" role="tablist" aria-label="파트너 분야">
        {[['ALL', '전체'] as [string, string], ...cats].map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={cat === id} className={cx('jb-tab', cat === id && 'is-on')} onClick={() => setCat(id)}>{label}</button>
        ))}
      </div>
      {sido && (
        <label className="su-check su-mt8" htmlFor="su-p-mine">
          <input id="su-p-mine" type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />
          <span>{sido} 대응 업체만 보기</span>
        </label>
      )}
      {cat === 'REALTY' && <p className="jb-banner" role="note">점포 임대는 등록 공인중개사 제휴를 전제로 문의 연결까지만 제공할 예정이에요. PLIT은 중개하거나 중개보수를 받지 않아요.</p>}
      {list.length ? (
        <div className="jb-grid su-grid">
          {list.map((p) => (
            <article key={p.id} className="jb-card">
              <div className="jb-card-top">{p.isDemo && <RfPill tone="gold">예시 파트너</RfPill>}<RfPill tone="cobalt">{p.categoryLabel}</RfPill></div>
              <p className="jb-title">{p.name}</p>
              <p className="jb-meta"><MapPin size={14} aria-hidden />{p.regions.join('·')} · {p.headline}</p>
              <p className="rf-muted">{p.desc}</p>
              <div className="jb-card-foot">
                <span className="jb-fine-inline">{p.isDemo ? '가상 업체 · 실제 제휴사 아님' : '제휴 업체'}</span>
                <Button size="sm" disabled title="제휴 확정 전에는 상담 신청을 받지 않아요">상담 신청 (제휴 준비 중)</Button>
              </div>
            </article>
          ))}
        </div>
      ) : <SuEmpty title="조건에 맞는 파트너가 없어요" desc="분야를 바꾸거나 지역 필터를 해제해 보세요." />}
    </SuShell>
  );
}

export default function Page() { return <Suspense fallback={<SuShell><SuLoading /></SuShell>}><Partners /></Suspense>; }
