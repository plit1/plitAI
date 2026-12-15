'use client';
import { useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { useRequireLogin } from '@/lib/use-login';
import { ButtonLink, cx } from '@/components/demo-ui';
import { indName, Meta, Program, SProfile, SuError, SuLegal, SuLoading, SuShell } from '@/components/startup';

/** 데모 suRoadmapSummary — 저장된 조건과 체크 상태로 만드는 규칙 기반 안내 (AI 아님) */
function summary(m: Meta | null, p: SProfile, recs: Program[]) {
  const where = p.sigungu ? `${p.sido} ${p.sigungu}` : p.sido || '지역 미정';
  const next = p.roadmap.find((t) => !t.done);
  const urgent = recs.filter((r) => r.life === 'CLOSING_SOON').length;
  return [
    `${indName(m, p.effectiveIndustry)} · ${where} · ${m?.stages[p.stage]?.label ?? p.stage} 단계 기준으로 ${p.progress.total}단계 중 ${p.progress.done}단계를 마쳤어요.`,
    next ? `다음은 「${next.title}」 단계예요.` : '모든 단계를 체크했어요. 개업 전 인허가 요건을 관할 기관에서 다시 확인하세요.',
    urgent ? `마감이 3일 이내인 지원사업이 ${urgent}건 있어요.` : recs.length ? `조건에 맞는 지원사업 ${recs.length}건을 살펴볼 수 있어요.` : '',
  ].filter(Boolean).join(' ');
}

export default function Roadmap() {
  const { ready } = useRequireLogin('/startup/roadmap');
  const meta = useApi<Meta>('/startup/meta');
  const { data, error, loading, reload, setData } = useApi<SProfile>(ready ? '/me/startup-profile' : null);
  const progs = useApi<{ items: Program[] }>(ready ? '/startup/programs?sort=match' : null);
  const [err, setErr] = useState<string | null>(null);
  const toggle = async (id: string, done: boolean) => {
    setErr(null);
    const prev = data!;
    const roadmap = prev.roadmap.map((t) => (t.id === id ? { ...t, done } : t));
    setData({ ...prev, roadmap, progress: { ...prev.progress, done: roadmap.filter((t) => t.done).length } }); // 즉시 반영 후 서버 값으로 확정
    try { setData(await api<SProfile>(`/me/startup-profile/roadmap/${id}`, { method: 'PUT', json: { done } })); } catch (e) { setData(prev); setErr(e instanceof ApiError ? e.message : '잠시 후 다시 시도해주세요.'); }
  };
  if (!ready || loading) return <SuShell><SuLoading /></SuShell>;
  if (error || !data) return <SuShell><SuError message={error?.message ?? '잠시 후 다시 시도해주세요.'} onRetry={reload} /></SuShell>;
  const m = meta.data;
  const pct = Math.round((data.progress.done / data.progress.total) * 100);
  const recs = (progs.data?.items ?? []).filter((r) => r.match && (r.match.level === 'HIGH' || r.match.level === 'MID'));
  return (
    <SuShell>
      <h1 className="jb-h1 jb-page-title">나의 창업 로드맵</h1>
      <section className="su-road-head" aria-label="로드맵 진행">
        <div className="rf-grow">
          <p className="jb-label">진행률</p>
          <strong className="su-road-pct num">{pct}%</strong>
          <span className="su-bar is-lg" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="로드맵 진행률"><span style={{ width: `${pct}%` }} /></span>
          <small className="rf-fine" data-testid="roadmap-progress">{data.progress.done}/{data.progress.total} 단계 완료 · 체크하면 내 계정에 저장돼요</small>
        </div>
        <div className="su-road-sum">
          <p className="jb-label">요약 · 규칙 기반 (AI 미연결)</p>
          <p>{summary(m, data, recs)}</p>
        </div>
      </section>
      <ol className="su-tasks">
        {data.roadmap.map((t, i) => (
          <li key={t.id} className={cx(t.done && 'is-done')}>
            <label className="su-task-check" htmlFor={`su-t-${t.id}`}>
              <input id={`su-t-${t.id}`} type="checkbox" checked={t.done} aria-label={`${i + 1}. ${t.title}`} onChange={(e) => toggle(t.id, e.target.checked)} />
              <span className="su-task-n" aria-hidden="true">{t.done ? '✓' : i + 1}</span>
            </label>
            <div className="rf-grow">
              <strong>{t.title}</strong>
              <small>{t.done ? '완료' : t.desc}</small>
              {t.id === 'permit' && (
                <div className="su-permit">
                  <p className="jb-label">{data.industryChecks.length ? `${indName(m, data.effectiveIndustry)} 확인할 항목 (예시)` : '업종을 정하면 확인 항목을 보여드려요'}</p>
                  {data.industryChecks.length > 0 && <ul className="list-disc pl-5 text-sm">{data.industryChecks.map((c) => <li key={c}>{c}</li>)}</ul>}
                  <SuLegal />
                </div>
              )}
            </div>
            {t.path && <ButtonLink href={t.path} size="sm" variant="ghost">바로 가기</ButtonLink>}
          </li>
        ))}
      </ol>
      {err && <p className="rf-msg is-err" role="alert">{err}</p>}
      <p className="jb-policy">요약 문장은 저장된 조건과 체크 상태로 만든 안내예요. 승인 자격, 실제 창업 비용, 법적 요건을 사실로 단정하지 않아요.</p>
    </SuShell>
  );
}
