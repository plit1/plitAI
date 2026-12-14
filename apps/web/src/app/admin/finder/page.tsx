'use client';
/** 내 자격증 찾기 · 관리자 (데모 AfAdminPage): 추천 가중치·자격증 태그·전환 지표·추천 로그·데이터 출처. 변경은 서버 감사 로그에 남는다 */
import { useEffect, useMemo, useState } from 'react';
import { AdminError, AdminShell, fmtDateTime } from '@/components/admin';
import { Button } from '@/components/demo-ui';
import type { CertRecord, Options, WeightKey } from '@/components/finder';
import { Spinner } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useApi } from '@/lib/use-api';

interface Admin {
  engine: string; seedDate: string; weights: Record<WeightKey, number>; defaults: Record<WeightKey, number>; labels: Record<WeightKey, string>;
  weightHistory: { weights: Record<WeightKey, number>; createdAt: string }[]; interests: [string, string][];
  certs: (CertRecord & { interestWeights: Record<string, number>; customized: boolean })[];
  metrics: Record<string, number>;
  logs: { at: string; engine: string; weights: Record<WeightKey, number>; input: { interests: Record<string, number>; goal: string; majors: string[]; region: boolean }; starter: boolean; top: { id: string; name: string; score: number; parts: Record<WeightKey, number> }[] }[];
  sources: { id: string; name: string; url: string; scope: string; status: string }[];
}

export default function AdminFinder() {
  const { data, error, loading, reload } = useApi<Admin>('/admin/finder');
  const opts = useApi<Options>('/finder/options');
  const lb = useMemo(() => ({ i: Object.fromEntries(opts.data?.interests ?? []), g: Object.fromEntries(opts.data?.goals ?? []), m: Object.fromEntries(opts.data?.majors ?? []) }) as Record<'i' | 'g' | 'm', Record<string, string>>, [opts.data]);
  const [w, setW] = useState<Record<WeightKey, number> | null>(null);
  const [sel, setSel] = useState('engineer-info'), [q, setQ] = useState(''), [tagTxt, setTagTxt] = useState(''), [jobTxt, setJobTxt] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string; code?: string } | null>(null);
  useEffect(() => { if (data) setW(data.weights); }, [data]);
  const rec = data?.certs.find((c) => c.certId === sel);
  useEffect(() => {
    if (!rec) return;
    setTagTxt(Object.entries(rec.interestWeights).map(([a, b]) => `${a}:${b}`).join(', '));
    setJobTxt(rec.jobs.join(', '));
  }, [rec?.certId, data]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = useMemo(() => (data?.certs ?? []).filter((c) => !q.trim() || c.name.includes(q.trim())), [data, q]);
  const run = async (fn: () => Promise<unknown>, text: string) => {
    setMsg(null);
    try { await fn(); setMsg({ ok: true, text }); reload(); } catch (e) { setMsg(e instanceof ApiError ? { ok: false, text: e.message, code: e.code } : { ok: false, text: '처리하지 못했어요.' }); }
  };
  if (loading || !data || !w) return <AdminShell title="자격증 추천 설정">{error ? <AdminError code={error.code} message={error.message} /> : <Spinner />}</AdminShell>;
  const keys = Object.keys(data.defaults) as WeightKey[];
  const sum = keys.reduce((a, k) => a + (w[k] || 0), 0), runs = data.metrics.runs ?? 0;
  const rate = (k: string) => (runs ? `실행 대비 ${Math.round(((data.metrics[k] ?? 0) / runs) * 100)}%` : '');
  const off = data.certs.filter((c) => c.verify === 'official').length;
  return (
    <AdminShell title="자격증 추천 설정">
      <p className="text-sm text-ink-soft">자격증 태그·관련 직무, 추천 가중치, 추천 로그, 전환 지표, 데이터 출처를 관리해요. 변경은 다음 추천부터 반영되고 감사 로그에 남아요.</p>
      {msg && (msg.ok ? <p role="status" className="card bg-clear/20 p-3 text-sm font-semibold">{msg.text}</p> : <AdminError code={msg.code} message={msg.text} />)}

      <section className="af-card" aria-labelledby="w-h">
        <h2 id="w-h" className="af-h2">추천 가중치</h2>
        <p className="af-fine">초기 가정값 · 합계 {sum} (계산 시 비율로 정규화, 답하지 않은 항목은 나머지에 재분배)</p>
        <div className="af-wgrid">
          {keys.map((k) => (
            <label key={k} className="af-wrow">
              <span>{data.labels[k]}</span>
              <input type="range" min={0} max={60} value={w[k]} onChange={(e) => setW({ ...w, [k]: Number(e.target.value) })} aria-label={`${data.labels[k]} 가중치`} />
              <b>{w[k]} · {sum ? Math.round((w[k] / sum) * 100) : 0}%</b>
            </label>
          ))}
        </div>
        <div className="af-row">
          <Button size="sm" onClick={() => run(() => api('/admin/finder/weights', { method: 'PUT', json: w }), '가중치를 저장했어요.')}>가중치 저장</Button>
          <Button size="sm" variant="outline" onClick={() => setW(data.defaults)}>초기값({keys.map((k) => data.defaults[k]).join('·')})으로</Button>
        </div>
        {data.weightHistory.length > 0 && <p className="af-fine">최근 변경 {fmtDateTime(data.weightHistory[0].createdAt)}</p>}
      </section>

      <section className="af-card" aria-labelledby="c-h">
        <h2 id="c-h" className="af-h2">자격증 데이터·태그</h2>
        <p className="af-fine">{data.certs.length}종 · 공식 출처 연결 {off} · 공식 확인 필요(민간) {data.certs.length - off} · 기준일 {data.seedDate} · 창업 업종 매핑은 창업 지원사업 메뉴에서 수정</p>
        <div className="af-admin-grid">
          <div>
            <input className="af-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="자격증 검색" aria-label="자격증 검색" />
            <ul className="af-alist">
              {list.map((c) => (
                <li key={c.certId}><button type="button" className={sel === c.certId ? 'is-on' : undefined} onClick={() => setSel(c.certId)}>
                  <span>{c.name}</span><small>{c.qualificationType}{c.verify === 'check' ? ' · 확인 필요' : ''}{c.customized ? ' · 수정됨' : ''}</small>
                </button></li>
              ))}
            </ul>
          </div>
          {rec && (
            <div className="af-aform">
              <h3>{rec.name}</h3>
              <dl className="af-detail">
                {([
                  ['certificate_id', rec.certId], ['qualification_type', rec.qualificationType], ['issuing_organization', rec.issuer], ['official_source_url', rec.officialUrl],
                  ['eligibility', rec.eligText], ['work_environment_tags', rec.envTags.join(', ')], ['related_startup', rec.startup?.name ?? '—'], ['data_updated_at', rec.dataUpdatedAt],
                ] as [string, string][]).map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}
              </dl>
              <label className="af-lbl">interest_tags (태그:0~1 · 사용 가능: {data.interests.map((x) => x[0]).join(', ')})
                <input className="af-input" value={tagTxt} onChange={(e) => setTagTxt(e.target.value)} maxLength={300} /></label>
              <label className="af-lbl">related_job_categories (쉼표 구분 · 비우면 취업하기 키워드 사용)
                <input className="af-input" value={jobTxt} onChange={(e) => setJobTxt(e.target.value)} maxLength={300} /></label>
              <div className="af-row">
                <Button size="sm" onClick={() => run(() => api(`/admin/finder/certs/${rec.certId}`, { method: 'PUT', json: { interests: tagTxt, jobs: jobTxt } }), '저장했어요. 다음 추천부터 반영돼요.')}>저장</Button>
                <Button size="sm" variant="outline" disabled={!rec.customized} onClick={() => run(() => api(`/admin/finder/certs/${rec.certId}`, { method: 'DELETE' }), '기본값으로 되돌렸어요.')}>기본값</Button>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="af-card" aria-labelledby="m-h">
        <h2 id="m-h" className="af-h2">전환 지표</h2>
        <div className="af-metrics">
          {([['추천 실행', runs, ''], ['상세보기', data.metrics.detail ?? 0, rate('detail')], ['챌린지 이동', data.metrics.challenge ?? 0, rate('challenge')], ['취업하기 이동', data.metrics.jobs ?? 0, rate('jobs')],
            ['창업하기 이동', data.metrics.startup ?? 0, rate('startup')], ['결과 저장', data.metrics.save ?? 0, rate('save')], ['진입 AI / 검색', `${data.metrics.entry_ai ?? 0} / ${data.metrics.entry_search ?? 0}`, '']] as [string, string | number, string][])
            .map(([a, b, c]) => <div key={a} className="af-metric"><span>{a}</span><strong>{b}</strong>{c && <small>{c}</small>}</div>)}
        </div>
      </section>

      <section className="af-card" aria-labelledby="l-h">
        <h2 id="l-h" className="af-h2">추천 로그 · 근거 (최근 {data.logs.length})</h2>
        <p className="af-fine">누가 받았는지 연결하지 않고, MBTI·지역명·학력·상태는 기록하지 않아요.</p>
        {data.logs.length === 0 ? <p className="af-fine">아직 추천 실행 기록이 없어요.</p> : (
          <ul className="af-logs">
            {data.logs.map((l, i) => (
              <li key={i}><details>
                <summary><b>{fmtDateTime(l.at)}</b> · {[...Object.entries(l.input.interests).map(([t, v]) => `${lb.i[t] ?? t}(${v})`), lb.g[l.input.goal] ?? l.input.goal, ...l.input.majors.map((m) => lb.m[m] ?? m), l.input.region ? '지역 입력' : ''].filter(Boolean).join(' · ') || '입력 없음'}</summary>
                <p className="af-fine">{l.engine} · 반영 가중치 {l.starter ? '입문 기준' : keys.filter((k) => l.weights[k] > 0).map((k) => `${data.labels[k]} ${Math.round(l.weights[k] * 100)}%`).join(' · ')}</p>
                <ol>{l.top.map((t) => <li key={t.id}>{t.name} {Math.round(t.score)}점 — {keys.map((k) => `${data.labels[k]} ${Math.round((t.parts[k] ?? 0) * 100)}`).join(' / ')}</li>)}</ol>
              </details></li>
            ))}
          </ul>
        )}
      </section>

      <section className="af-card" aria-labelledby="s-h">
        <h2 id="s-h" className="af-h2">데이터 출처 · 공식 API 연결 상태</h2>
        <p className="af-fine">인증키가 없으면 기본 자격증 데이터로 동작해요. 엔드포인트·필드·인증 요건은 공식 명세 확인 후 서버 어댑터에 연결해요.</p>
        <ul className="af-src">
          {data.sources.map((s) => (
            <li key={s.id}>
              <div><strong>{s.name}</strong><small>{s.scope}</small></div>
              <span className="rf-pill rf-t-gold">미연결 · 인증키 없음</span>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="af-link">공식 사이트 ↗</a>
            </li>
          ))}
        </ul>
        <p className="af-fine">추천 엔진 {data.engine} · 추천 이유는 자격증 태그 기반 기본 설명(외부 AI 미사용)</p>
      </section>
    </AdminShell>
  );
}
