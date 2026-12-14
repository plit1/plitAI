'use client';
/**
 * AI 부스터 분석 — 데모 v3.0 BpAiPage 구성 (1 꿈 로드맵 · 2 학습량+가벼운 테스트 → PLIT 도전 지표(추정) · 3 부스터 상세 분석 · 4 캐릭터 연계 미션).
 * 계산은 모두 서버(/ai/*)에서 하고, 상세 분석·추세·미션은 서버가 해당 회차 이용권을 확인한 뒤에만 내려준다.
 * 외부 AI 를 호출하지 않으며 "합격 확률"이 아닌 추정 지표로만 표시한다. 비교 수치는 표본이 모자라면 숨긴다 (임의 수치 금지).
 */
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { useRequireLogin } from '@/lib/use-login';
import { ErrorBox, Spinner } from '@/components/ui';
import { Button, ButtonLink, cx, dotDate, PageHead, PlanTag, won } from '@/components/demo-ui';
import { BpBar, BpPill, BpWdl, RfPill, signed } from '@/components/booster';
import { GxPetArt } from '@/components/pet-art';

interface Opt { id: string; certId: string; certName: string; round: string; examDate: string; status: string; pass: { expiresAt: string } | null; plan: string | null }
interface Options { price: number; analysisXp: number; missionXp: number; items: Opt[] }
interface View {
  offering: { id: string; round: string; examDate: string; status: string; durationDays: number };
  cert: { id: string; name: string; field: string };
  pass: { expiresAt: string } | null; enrollment: { id: string; plan: string } | null;
  record: { avg7: number; weekMin: number; progress: number; accuracy: number | null; subjects: { name: string; progress: number }[]; daysLeft: number } | null;
  price: number; analysisXp: number; missionXp: number;
  checks: [string, string][]; scale: [number, string][];
  agg: { sample: number; fullSample: number; minSample: number; winPct: number; enough: boolean; avgDaily: number | null; avgHours: number | null; avgProgress: number | null; avgQuiz: number | null };
  booster: null | {
    phases: { weeks: number; items: { name: string; from: number; to: number; flex: number; desc: string }[] };
    weeklyGoalHours: number; ranks: { rank: number; of: number; topPct: number } | null;
    distribution: { lo: number; hi: number | null; count: number }[] | null;
    trend: { id: string; value: number | null; at: string }[];
  };
  todayAnalysis: boolean; missions: { id: string; title: string; done: boolean }[]; disclaimer: string;
}
interface Row { label: string; me: number | null; avg: number | null; unit: string; pct: number | null; wdl: string | null }
interface Result {
  hours: number; progress: number; test: number; daily: number; estimate: number | null; basis: string;
  index: { version: string; engine: string; explanation: string[] };
  compare: { avgDaily: number; pct: number | null; wdl: string | null; sample: number } | null;
  detail: { rows: Row[]; myBin: number } | null;
}
interface Dream { roadmap: null | { title: string; steps: { stage: string; reason: string; need: string; use: string; cert: { id: string; name: string }; offering: { id: string } | null }[] } }
interface Mate { adopted: boolean; pet: { species: 'DOG' | 'CAT'; name: string; costume: string } | null; level: number; xp: number }

const DREAMS = ['카페 창업', '뷰티 전문가', '병원 취업', '회계 사무', '아이를 가르치는 일', '산업 현장 안전관리자'];
type Msg = { ok: boolean; text: string } | null;
const fmtTime = (iso: string) => { const k = new Date(new Date(iso).getTime() + 9 * 3600000); return `${k.getUTCMonth() + 1}.${k.getUTCDate()} ${String(k.getUTCHours()).padStart(2, '0')}:${String(k.getUTCMinutes()).padStart(2, '0')}`; };

function Locked({ offeringId, price }: { offeringId: string; price: number }) {
  return (
    <div className="bp-locked">
      <b>부스터 상세 분석은 이 회차의 플릿 부스터 패스로 열려요</b>
      <ul className="bp-feat bp-mt8">{['상세 경쟁 순위 · 분포 · 상위 %', 'PLIT 도전 지표(추정)·학습량 추세', '확장 WIN/DRAW/LOSE (지표별)', '목표별 확장 로드맵 · 부스터 미션'].map((x) => <li key={x}>{x}</li>)}</ul>
      <ButtonLink href={`/ai/pass/${offeringId}`} size="sm" variant="dark" className="rf-mt8">{`플릿 부스터 패스 보기 · ${won(price)} · 회차당 1회`}</ButtonLink>
    </div>
  );
}

function AiPage() {
  const { ready } = useRequireLogin('/ai');
  const sp = useSearchParams(); const router = useRouter();
  const opts = useApi<Options>(ready ? '/ai/options' : null);
  const qSession = sp.get('session');
  const sid = qSession || opts.data?.items.find((x) => x.plan)?.id || opts.data?.items[0]?.id || null;
  const view = useApi<View>(ready && sid ? `/ai/sessions/${encodeURIComponent(sid)}` : null);
  const mate = useApi<Mate>(ready ? '/me/mate' : null);
  const [dream, setDream] = useState(sp.get('dream') ?? '');
  const [road, setRoad] = useState<Dream['roadmap'] | 'none' | null>(null);
  const [hours, setHours] = useState(''); const [prog, setProg] = useState('');
  const [ans, setAns] = useState<Record<string, number>>({});
  const [res, setRes] = useState<Result | null>(null); const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null); const [burst, setBurst] = useState(0);

  const v = view.data;
  useEffect(() => {
    setRes(null); setAns({}); setMsg(null);
    if (v?.record) { setHours(String(Math.round(v.record.weekMin / 6) / 10 || '')); setProg(String(v.record.progress)); } else { setHours(''); setProg(''); }
  }, [v?.offering.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const runRoad = async (q = dream) => {
    if (!q.trim()) return;
    try { const r = await api<Dream>(`/finder/dream?q=${encodeURIComponent(q.trim())}`); setRoad(r.roadmap ?? 'none'); } catch { setRoad('none'); }
  };
  useEffect(() => { const d = sp.get('dream'); if (d) { setDream(d); runRoad(d); } }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ready || opts.loading) return <Spinner />;
  if (opts.error) return <ErrorBox message={opts.error.message} onRetry={opts.reload} />;
  if (!opts.data || !opts.data.items.length || !sid) return <div className="mx-auto max-w-3xl"><PageHead title="AI 부스터 분석" /><p className="rounded-2xl bg-surface p-6 text-sm text-ink-soft">지금 분석할 수 있는 시험 회차가 없어요. <Link href="/" className="bp-link">챌린지 둘러보기 ›</Link></p></div>;
  if (view.error) return <ErrorBox message={view.error.message} onRetry={view.reload} />;
  if (!v) return <Spinner />;

  const pass = v.pass, enr = v.enrollment, rec = v.record, agg = v.agg, B = v.booster;
  const analyze = async () => {
    const h = Number(hours), p = Number(prog);
    if (hours === '' || !(h >= 0 && h <= 80)) return setMsg({ ok: false, text: '주간 학습시간을 0~80시간으로 입력해주세요.' });
    if (prog === '' || !(p >= 0 && p <= 100)) return setMsg({ ok: false, text: '진도율을 0~100%로 입력해주세요.' });
    if (v.checks.some(([id]) => ans[id] === undefined)) return setMsg({ ok: false, text: '가벼운 테스트 5문항에 모두 답해주세요.' });
    setBusy(true); setMsg(null);
    try {
      const r = await api<{ xp: number; noPet: boolean; result: Result }>(`/ai/sessions/${encodeURIComponent(v.offering.id)}/analyze`, { method: 'POST', json: { hours: h, progress: p, answers: v.checks.map(([id]) => ans[id]) } });
      setRes(r.result);
      if (r.xp) setMsg({ ok: true, text: r.noPet ? `분석 완료 · 메이트를 고르면 XP가 쌓여요` : `분석 완료 · 메이트 +${r.xp}XP` });
      view.reload(); mate.reload();
    } catch (e) { setMsg({ ok: false, text: e instanceof ApiError ? e.message : '분석하지 못했어요. 잠시 후 다시 시도해주세요.' }); } finally { setBusy(false); }
  };
  const mission = async (id: string) => {
    try {
      const r = await api<{ xp: number; noPet: boolean }>(`/ai/sessions/${encodeURIComponent(v.offering.id)}/missions/${id}`, { method: 'POST' });
      setBurst(Date.now());
      setMsg({ ok: true, text: r.noPet ? '미션 완료! 메이트를 고르면 XP가 쌓여요.' : `부스터 미션 완료 · 메이트 +${r.xp}XP` });
      view.reload(); mate.reload();
    } catch (e) { setMsg({ ok: false, text: e instanceof ApiError ? e.message : '미션을 완료하지 못했어요.' }); }
  };
  const dist = B?.distribution ?? [], dmax = Math.max(1, ...dist.map((x) => x.count));
  const myD = res?.daily ?? null;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHead title="AI 부스터 분석" desc="챌린지에 참여하지 않아도 무료로 쓸 수 있어요. 플릿 부스터 패스가 있으면 상세 분석이 열려요." right={<ButtonLink href="/my/passes" size="sm" variant="outline">내 이용권</ButtonLink>} />
      <p className="bp-demo-note"><b>안내</b> AI 결과는 PLIT 내부 학습 기록으로 계산한 추정 지표(PLIT 도전 지표)예요. 실제 검증된 합격 확률이 아니며 외부 합격자·합격률 통계와 외부 AI 서비스는 쓰지 않아요. 비교 수치는 같은 회차·같은 챌린지 익명 집계이고, 표본이 {agg.minSample}명 미만이면 표시하지 않아요.</p>

      <section className="bp-card">
        <label className="rf-label" htmlFor="bp-ses">분석할 시험 회차</label>
        <select id="bp-ses" className="rf-input" value={v.offering.id} onChange={(e) => router.replace(`/ai?session=${encodeURIComponent(e.target.value)}`)}>
          {opts.data.items.map((o) => <option key={o.id} value={o.id}>{`${o.certName} · ${o.round}`}</option>)}
        </select>
        <div className="rf-row rf-mt12">
          <BpPill st={pass ? 'ACTIVE' : 'NONE'} />
          <span className="rf-fine">{pass ? `플릿 부스터 패스 · ${dotDate(pass.expiresAt)}까지` : '플릿 부스터 패스 미보유 · 기본 분석만 표시'}</span>
          {enr && <PlanTag plan={enr.plan} />}
          {enr && <span className="rf-fine">참여 중 · 학습 기록 연동</span>}
          {!pass && <ButtonLink href={`/ai/pass/${v.offering.id}`} size="sm" variant="dark">패스 보기</ButtonLink>}
        </div>
      </section>

      <section className="bp-card bp-mt16">
        <b className="bp-card-title">1 · 꿈에서 시작하는 자격증 로드맵</b>
        <p className="rf-fine">하고 싶은 일을 적으면 필요한 자격증과 도전 순서를 추천해요. (기본 무료)</p>
        <div className="bp-inline bp-mt8">
          <input className="rf-input" value={dream} placeholder="예) 산업 현장 안전관리자, 카페 창업" aria-label="꿈 또는 희망 직업" onChange={(e) => setDream(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') runRoad(); }} />
          <Button onClick={() => runRoad()} disabled={!dream.trim()}>추천받기</Button>
        </div>
        <div className="rf-row rf-mt8">{DREAMS.map((x) => <button key={x} type="button" className="bp-chip" onClick={() => { setDream(x); runRoad(x); }}>{x}</button>)}</div>
        {road === 'none' && <p className="rf-msg is-err">딱 맞는 분야를 찾지 못했어요. <Link href="/finder" className="bp-link">내 자격증 찾기에서 더 자세히 ›</Link></p>}
        {road && road !== 'none' && (
          <div className="bp-mt12">
            <div className="rf-row"><RfPill tone="cobalt">{road.title}</RfPill><span className="rf-fine">추천 도전 순서</span></div>
            <ol className="bp-road">
              {road.steps.map((s, i) => (
                <li key={s.cert.id}>
                  <span className="bp-road-n">{i + 1}</span>
                  <div className="rf-grow">
                    <b>{s.cert.name}</b><div className="rf-fine">{s.reason}</div>
                    {pass && <div className="bp-ext">{`확장: ${i === 0 ? '지금 회차에서 도전' : i === 1 ? '1단계 합격 후 약 3개월 뒤' : '약 6개월 뒤'} · 필요 이유 ${s.need} · 활용 ${s.use}`}</div>}
                  </div>
                  {s.offering && <ButtonLink href={`/challenges/${s.offering.id}`} size="sm" variant="outline">챌린지</ButtonLink>}
                </li>
              ))}
            </ol>
            {B ? (
              <div className="bp-mt12">
                <b className="bp-sub">{`목표별 확장 로드맵 · ${v.cert.name} ${B.phases.weeks}주`}</b>
                <div className="bp-phases">{B.phases.items.map((p) => <div key={p.name} className="bp-phase" style={{ flex: p.flex }}><b>{p.name}</b><span>{`${p.from}~${p.to}주`}</span><span>{p.desc}</span></div>)}</div>
                <p className="rf-fine rf-mt8">{agg.enough ? `주간 목표 ${B.weeklyGoalHours}시간 · 같은 챌린지 최근 7일 평균 ${agg.avgHours}시간 기준` : `주간 목표 ${B.weeklyGoalHours}시간 · 권장 학습량 기준 (챌린지 데이터 수집 중)`}</p>
              </div>
            ) : <p className="rf-fine rf-mt8">🔒 주차별 확장 로드맵은 플릿 부스터 패스로 열려요.</p>}
          </div>
        )}
      </section>

      <section className="bp-card bp-mt16">
        <b className="bp-card-title">2 · 학습량 + 가벼운 테스트 → PLIT 도전 지표 (추정)</b>
        <div className="bp-grid2 bp-mt8">
          <label><span className="rf-fine">주간 학습시간 (시간)</span><input className="rf-input" type="number" min={0} max={80} inputMode="decimal" value={hours} onChange={(e) => setHours(e.target.value)} placeholder="예) 8" /></label>
          <label><span className="rf-fine">진도율 (%)</span><input className="rf-input" type="number" min={0} max={100} inputMode="numeric" value={prog} onChange={(e) => setProg(e.target.value)} placeholder="예) 45" /></label>
        </div>
        {rec && <p className="rf-fine rf-mt8">{`챌린지 학습 기록에서 불러왔어요 · 최근 7일 일평균 ${rec.avg7}분 · 진도 ${rec.progress}% · 분석에는 입력 시간 대신 내부 학습 기록을 써요`}</p>}
        <ol className="bp-quiz">
          {v.checks.map(([id, t], i) => (
            <li key={id}>
              <span>{`${i + 1}. ${t}`}</span>
              <div className="rf-seg" role="radiogroup" aria-label={t}>
                {v.scale.map(([val, l]) => <button key={val} type="button" role="radio" aria-checked={ans[id] === val} className={cx('rf-seg-btn', ans[id] === val && 'is-on')} onClick={() => setAns({ ...ans, [id]: val })}>{l}</button>)}
              </div>
            </li>
          ))}
        </ol>
        <Button className="bp-w-full bp-mt12" disabled={busy} onClick={analyze}>{busy ? '분석 중…' : 'AI 분석하기'}</Button>
        {msg && <p role="status" className={`rf-msg ${msg.ok ? 'is-ok' : 'is-err'}`}>{msg.text}</p>}
        {res && (
          <div className="bp-result">
            <div><span className="rf-fine">PLIT 도전 지표 (추정)</span><div className="bp-big">{res.estimate ?? '–'}</div><span className="bp-tag">추정 지표</span></div>
            <div className="rf-grow">
              <div className="rf-fine">{`근거: ${res.basis} · 테스트 ${res.test}점 · 일평균 ${res.daily}분 · 진도 ${res.progress}%`}</div>
              <ul className="an-ul rf-fine bp-mt8">{res.index.explanation.map((x) => <li key={x}>{x}</li>)}</ul>
              <div className="rf-fine">{`${res.index.version} · ${res.index.engine} · 입력·가중치 저장됨`}</div>
              {res.compare && agg.avgDaily != null ? (
                <div className="bp-mt8">
                  <BpBar label="일평균 학습시간 (최근 7일)" me={res.daily} avg={agg.avgDaily} unit="분" max={Math.max(120, res.daily, agg.avgDaily) * 1.1} />
                  {agg.avgProgress != null && <BpBar label="진도율" me={res.progress} avg={agg.avgProgress} unit="%" />}
                  <div className="rf-row rf-mt8"><span className="rf-fine">{`같은 회차·같은 챌린지 ${res.compare.sample.toLocaleString('ko-KR')}명(플릿런·플릿 부스터 패스) 최근 7일 일평균 대비 ${signed(res.compare.pct, '%')}`}</span><BpWdl r={res.compare.wdl} /></div>
                  {!rec && <p className="rf-fine">참여 전 입력값은 비교에만 쓰고 챌린지 집계에는 넣지 않아요.</p>}
                </div>
              ) : <p className="rf-msg is-err">{`챌린지 데이터 수집 중 · 집계 대상 ${agg.sample}명 (7일 관찰 ${agg.fullSample}명 · 최소 ${agg.minSample}명). 임의의 비교 수치는 표시하지 않아요.`}</p>}
            </div>
          </div>
        )}
      </section>

      <section className="bp-card bp-mt16">
        <div className="rf-row rf-between"><b className="bp-card-title">3 · 부스터 상세 분석</b><PlanTag plan="PREMIUM" /></div>
        {!B ? <Locked offeringId={v.offering.id} price={v.price} /> : !res ? <p className="rf-fine rf-mt8">위에서 AI 분석을 실행하면 상세 비교·추세·순위가 표시돼요.</p> : !agg.enough || !res.detail ? <p className="rf-msg is-err">챌린지 데이터 수집 중 · 상세 순위·퍼센타일·분포를 숨겨요.</p> : (
          <div className="bp-mt8">
            <div className="bp-kpis">
              <div><span>최근 7일 순위</span><b>{B.ranks ? `${B.ranks.rank.toLocaleString('ko-KR')}위` : '–'}</b><em>{B.ranks ? `${B.ranks.of.toLocaleString('ko-KR')}명 중 · 동점 같은 순위` : rec ? '7일 관찰 후 표시' : '참여 후 표시'}</em></div>
              <div><span>상위</span><b>{B.ranks ? `${B.ranks.topPct}%` : '–'}</b><em>내부 기록 기준</em></div>
              <div><span>평균 대비</span><b>{signed(res.detail.rows[0]?.pct ?? null, '%')}</b><em><BpWdl r={res.detail.rows[0]?.wdl ?? null} /></em></div>
            </div>
            {!rec && <p className="rf-fine">참여 전에는 순위를 매기지 않아요. 아래 분포에서 입력값이 속한 구간만 표시해요.</p>}
            <b className="bp-sub bp-mt16">{`최근 7일 일평균 분포 (분) · 7일 관찰 ${agg.fullSample.toLocaleString('ko-KR')}명`}</b>
            <div className="bp-dist" role="img" aria-label={`최근 7일 일평균 학습시간 분포, 내 위치 ${myD}분`}>
              {dist.map((x, i) => <div key={x.lo} className={cx('bp-dist-col', i === res.detail!.myBin && 'is-me')}><i style={{ height: Math.max(4, (x.count / dmax) * 100) + '%' }} /><span>{x.hi == null ? `${x.lo}+` : x.lo}</span></div>)}
            </div>
            <b className="bp-sub bp-mt16">확장 WIN / DRAW / LOSE</b>
            <div className="rf-table-wrap">
              <table className="bp-table">
                <thead><tr><th>지표</th><th>나</th><th>챌린지 평균</th><th>차이</th><th>결과</th></tr></thead>
                <tbody>{res.detail.rows.map((r) => <tr key={r.label}><th scope="row">{r.label}</th><td>{r.me == null ? '–' : r.me + r.unit}</td><td>{r.avg == null ? '집계 중' : r.avg + r.unit}</td><td>{signed(r.pct, '%')}</td><td><BpWdl r={r.wdl} /></td></tr>)}</tbody>
              </table>
            </div>
            <p className="rf-fine">{`판정: 챌린지 평균 대비 +${agg.winPct}% 초과 WIN · ±${agg.winPct}% 이내 DRAW · −${agg.winPct}% 초과 LOSE (운영 정책값). 가벼운 테스트(자가 점검)는 다른 참가자와 비교하지 않아요.`}</p>
            <b className="bp-sub bp-mt16">추세 (최근 분석 · PLIT 도전 지표)</b>
            {B.trend.length < 2 ? <p className="rf-fine">분석을 2회 이상 하면 지표 추세가 쌓여요.</p> : (
              <div className="bp-trend">{B.trend.map((h) => <div key={h.id} className="bp-trend-col"><div className="bp-trend-bars"><i className="is-me" style={{ height: (h.value ?? 0) + '%' }} /></div><span>{fmtTime(h.at)}</span></div>)}</div>
            )}
            {rec && agg.avgProgress != null && rec.subjects.length > 0 && (
              <>
                <b className="bp-sub bp-mt16">{`과목별 진도 (내 기록) · 챌린지 평균 전체 진도 ${agg.avgProgress}%`}</b>
                {rec.subjects.map((sj) => <BpBar key={sj.name} label={sj.name} me={Math.round(sj.progress)} avg={agg.avgProgress!} unit="%" />)}
              </>
            )}
            <p className="rf-fine rf-mt8">{v.disclaimer}</p>
          </div>
        )}
      </section>

      <section key={burst} className={cx('bp-card bp-mt16', burst > 0 && Date.now() - burst < 1500 && 'bp-burst')}>
        <b className="bp-card-title">4 · 캐릭터 연계 · 오늘의 도전 미션</b>
        {mate.data?.adopted && mate.data.pet ? (
          <div className="rf-row rf-mt8">
            <GxPetArt species={mate.data.pet.species} level={mate.data.level} costume={mate.data.pet.costume} size={72} />
            <div><b>{`${mate.data.pet.name} · LV.${mate.data.level}`}</b><div className="rf-fine">{`누적 ${mate.data.xp.toLocaleString('ko-KR')} XP · AI 분석 +${v.analysisXp}XP(하루 1회) · 부스터 미션 +${v.missionXp}XP`}</div></div>
          </div>
        ) : (
          <div className="rf-row rf-mt8"><span className="rf-fine">메이트를 고르면 AI 분석·미션 결과가 경험치(XP)로 쌓여요.</span><ButtonLink href="/my/mate" size="sm" variant="outline">메이트 고르기</ButtonLink></div>
        )}
        <ul className="bp-missions">
          <li className={v.todayAnalysis ? 'is-done' : ''}><span>AI 분석 1회 완료</span><em>{v.todayAnalysis ? '완료' : '기본 · 무료'}</em></li>
          {v.missions.map((m) => (
            <li key={m.id} className={m.done ? 'is-done' : ''}>
              <span>{m.title}</span>
              {pass ? <Button size="sm" variant={m.done ? 'ghost' : 'clear'} disabled={m.done} onClick={() => mission(m.id)}>{m.done ? '완료' : `완료 +${v.missionXp}XP`}</Button> : <em>🔒 부스터</em>}
            </li>
          ))}
        </ul>
        <p className="rf-fine rf-mt8">XP 는 학습 동기용이에요. 포인트(P)와 별개이고 현금 가치가 없어요.</p>
      </section>
    </div>
  );
}
export default function Page() { return <Suspense fallback={<Spinner />}><AiPage /></Suspense>; }
