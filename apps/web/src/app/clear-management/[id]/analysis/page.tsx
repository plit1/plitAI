'use client';
/**
 * PLIT 도전 지표(추정) 상세 — 데모 v3.0 Zue. 서버 GET /enrollments/:id/index (구성요소·변화 기록·비교),
 * 시뮬레이션은 서버 같은 공식(GET .../index/simulate, 부스터). 변화 기록은 공부 완료·실력 점검 때 쌓인 실제 값만.
 */
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { ErrorBox, Spinner } from '@/components/ui';
import { ButtonLink, Card, PageHead, cx, dLabel } from '@/components/demo-ui';

interface Detail {
  plan: 'FREE' | 'PREMIUM'; daysLeft: number;
  index: { label: string; value: number | null; components: Record<string, number | null>; usedWeights: Record<string, number>; weights: Record<string, number>; explanation: string[]; disclaimer: string; version: string };
  record: { progress: number; accuracy: number | null; expectedScore: number | null; streak: number; avg7: number | null };
  history: { date: string; label: string; value: number | null }[];
  comparison: { sample: number; fullSample: number; minSample: number; groupAvg7: number | null; myAvg7: number | null; wdl: { status: string; reason: string | null; gapMin: number | null; gapPct: number | null }; topPct: number | null; note: string | null } | null;
}
const COMP: [string, string][] = [['study', '최근 7일 학습시간'], ['trend', '직전 주 대비 추세'], ['quiz', '간단 테스트'], ['progress', '진도율'], ['time', '남은 기간 페이스']];
const signed = (x: number | null, u = '') => (x == null ? '–' : `${x > 0 ? '+' : ''}${x}${u}`);

/** 데모 Que — 반원 게이지 */
function Gauge({ value }: { value: number | null }) {
  const len = Math.PI * 90, v = value ?? 0;
  return (
    <div className="relative mx-auto w-full max-w-[280px]">
      <svg viewBox="0 0 220 125" className="w-full" role="img" aria-label={`PLIT 도전 지표(추정) ${value ?? '집계 중'}점`}>
        <path d="M20 110 A90 90 0 0 1 200 110" fill="none" stroke="rgb(var(--ink) / 0.1)" strokeWidth="18" strokeLinecap="round" />
        <path d="M20 110 A90 90 0 0 1 200 110" fill="none" stroke="rgb(var(--cobalt))" strokeWidth="18" strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - v / 100)} style={{ transition: 'stroke-dashoffset 1s ease-out' }} />
      </svg>
      <div className="absolute inset-x-0 bottom-1 text-center"><span className="num text-[52px] font-extrabold leading-none">{value ?? '–'}</span><span className="ml-0.5 text-lg font-bold">점</span></div>
    </div>
  );
}

/** 지표 변화 — 한 계열 선 그래프 (세로축 0~100 고정, 점마다 값 툴팁) */
function HistoryChart({ data }: { data: Detail['history'] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 520, H = 220, L = 32, R = 12, T = 12, B = 28;
  const pts = data.map((d, i) => ({ ...d, x: L + (data.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (data.length - 1)), y: d.value == null ? null : T + (1 - d.value / 100) * (H - T - B) }));
  const line = pts.filter((p) => p.y != null).map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ');
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-64 w-full" role="img" aria-label="PLIT 도전 지표(추정) 날짜별 변화" onMouseLeave={() => setHover(null)}>
        {[0, 25, 50, 75, 100].map((t) => { const y = T + (1 - t / 100) * (H - T - B); return <g key={t}><line x1={L} x2={W - R} y1={y} y2={y} stroke="rgb(var(--ink) / 0.08)" /><text x={L - 6} y={y + 4} textAnchor="end" fontSize="11" fill="rgb(var(--ink-mute))">{t}</text></g>; })}
        {pts.map((p) => <text key={p.date} x={p.x} y={H - 8} textAnchor="middle" fontSize="11" fill="rgb(var(--ink-mute))">{p.label}</text>)}
        {hover != null && <line x1={pts[hover].x} x2={pts[hover].x} y1={T} y2={H - B} stroke="rgb(var(--ink) / 0.2)" />}
        <path d={line} fill="none" stroke="rgb(var(--cobalt))" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((p, i) => p.y != null && <circle key={p.date} cx={p.x} cy={p.y} r={hover === i ? 6 : 4} fill="rgb(var(--cobalt))" stroke="rgb(var(--surface))" strokeWidth="2" />)}
        {pts.map((p, i) => <rect key={`h${p.date}`} x={p.x - 20} y={T} width={40} height={H - T - B} fill="transparent" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0} aria-label={`${p.label} ${p.value ?? '계산 불가'}점`} />)}
      </svg>
      {hover != null && (
        <div className="pointer-events-none absolute top-0 rounded-xl bg-night px-3 py-1.5 text-xs text-white shadow" style={{ left: `${(pts[hover].x / W) * 100}%`, transform: 'translateX(-50%)' }}>
          {pts[hover].label} · <b className="num">{pts[hover].value ?? '–'}점</b>
        </div>
      )}
      <details className="mt-1 text-xs text-ink-soft"><summary className="cursor-pointer">표로 보기</summary>
        <table className="mt-2 w-full text-left"><thead><tr><th className="py-1">날짜</th><th>지표(추정)</th></tr></thead>
          <tbody>{data.map((d) => <tr key={d.date}><td className="py-0.5">{d.date}</td><td className="num">{d.value ?? '–'}</td></tr>)}</tbody></table>
      </details>
    </div>
  );
}

export default function AnalysisPage() {
  const { id } = useParams<{ id: string }>();
  const { data: d, error, loading, reload } = useApi<Detail>(`/enrollments/${id}/index`);
  const [addP, setAddP] = useState(0), [addA, setAddA] = useState(0);
  const [sim, setSim] = useState<number | null>(null);
  const premium = d?.plan === 'PREMIUM';
  useEffect(() => {
    if (!premium) return;
    const t = setTimeout(() => { api<{ value: number | null }>(`/enrollments/${id}/index/simulate?progress=${addP}&accuracy=${addA}`).then((r) => setSim(r.value)).catch(() => setSim(null)); }, 200);
    return () => clearTimeout(t);
  }, [premium, id, addP, addA]);
  if (loading && !d) return <Spinner />;
  if (error || !d) return <ErrorBox message={error?.message ?? '지표를 불러오지 못했어요.'} onRetry={reload} />;
  const r = d.record, c = d.comparison;
  const last = d.history.length > 1 ? d.history[d.history.length - 2].value : null;
  const diff = last != null && d.index.value != null ? d.index.value - last : null;
  const cmp = c && c.wdl.status !== 'UNAVAILABLE' && c.groupAvg7 != null && c.myAvg7 != null ? [{ name: '챌린지 평균', value: c.groupAvg7, me: false }, { name: '나', value: c.myAvg7, me: true }] : null;
  const mx = cmp ? Math.max(1, ...cmp.map((x) => x.value)) * 1.25 : 1;

  return (
    <div>
      <PageHead title="PLIT 도전 지표(추정) 상세" back={{ href: `/clear-management/${id}`, label: 'CLEAR 관리' }} />
      <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
        <Card className="p-6">
          <Gauge value={d.index.value} />
          <p className="mt-3 text-center text-sm text-ink-soft">{diff != null ? `직전 기록 ${last}점 · 변화 ${signed(diff, '점')}` : '기록이 쌓이면 변화를 보여드려요'}</p>
          <dl className="mt-6 grid grid-cols-3 gap-y-5 border-t border-ink-line pt-5 text-center">
            {([['진도', `${Math.floor(r.progress)}%`], ['Streak', `${r.streak}일`], ['정답률', r.accuracy == null ? '–' : `${r.accuracy}%`], ['학습량 위치', c?.topPct != null ? `상위 ${c.topPct}%` : '–'], ['D-day', dLabel(d.daysLeft)], ['예상점수', r.expectedScore ?? '–']] as const).map(([k, v]) => (
              <div key={k}><dt className="text-xs text-ink-mute">{k}</dt><dd className="num mt-1 text-2xl font-extrabold">{v}</dd></div>
            ))}
          </dl>
          <ul className="mt-5 space-y-1.5 text-sm">
            {COMP.map(([k, lb]) => (
              <li key={k} className="flex items-center justify-between rounded-lg bg-paper px-3 py-1.5">
                <span className="text-ink-soft">{lb} <span className="text-xs text-ink-mute">× {d.index.weights[k]}</span></span>
                <span className="num font-bold">{d.index.components[k] == null ? <span className="text-xs font-normal text-ink-mute">데이터 없음 · 제외</span> : `${d.index.components[k]}점`}</span>
              </li>
            ))}
          </ul>
          <p className="mt-5 rounded-xl bg-paper p-3 text-xs text-ink-soft">항목별 0~100점에 가중치를 곱해 합산하고, 데이터가 없는 항목은 빼고 재정규화해요 · 5~95점 · {d.index.version}. {d.index.disclaimer}</p>
        </Card>
        <Card className="p-6">
          <h2 className="font-bold">PLIT 도전 지표(추정) 변화</h2>
          {d.history.length === 0 ? <p className="mt-4 flex h-64 items-center justify-center rounded-2xl bg-paper text-sm text-ink-mute">아직 기록이 없어요. 공부를 완료하면 첫 기록이 남아요.</p> : <div className="mt-4"><HistoryChart data={d.history} /></div>}
          <p className="mt-2 text-xs text-ink-mute">{premium ? '공부 완료·실력 점검을 할 때마다 기록이 추가돼요. 같은 날은 마지막 값으로 보여드려요.' : '공부를 완료할 때마다 기록이 추가돼요.'}</p>
        </Card>
      </div>

      {premium ? (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Card className="p-6">
            <h2 className="font-bold">참가자 비교</h2>
            {cmp && c ? (
              <>
                <p className="mt-1 text-sm text-ink-soft">최근 7일 일평균 학습시간 · 같은 회차·같은 챌린지 {c.sample.toLocaleString()}명 (플릿런·플릿 부스터 패스)</p>
                <div className="mt-4 space-y-3">
                  {cmp.map((x) => (
                    <div key={x.name} className="flex items-center gap-3 text-sm">
                      <span className="w-20 shrink-0 text-ink-soft">{x.name}</span>
                      <div className="h-7 flex-1"><div className={cx('h-7 rounded-lg', x.me ? 'bg-cobalt' : 'bg-ink-mute')} style={{ width: `${(x.value / mx) * 100}%` }} /></div>
                      <span className="num w-14 shrink-0 text-right font-bold">{x.value}분</span>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-sm font-semibold">{c.wdl.status} · 평균 대비 {signed(c.wdl.gapMin, '분')} ({signed(c.wdl.gapPct, '%')}){c.topPct != null ? ` · 최근 7일 상위 ${c.topPct}%` : ''}</p>
              </>
            ) : <p className="mt-3 text-sm text-ink-soft">챌린지 데이터 수집 중 · 같은 회차 비교 인원이 {c?.minSample ?? 10}명 이상 모이고 기록이 쌓이면 열려요. 임의 값으로 채우지 않아요.</p>}
          </Card>
          <Card className="p-6">
            <h2 className="font-bold">상세 시뮬레이션</h2>
            <p className="mt-1 text-sm text-ink-soft">진도와 정답률을 올리면 PLIT 도전 지표(추정)가 어떻게 바뀌는지 미리 봐요. 학습시간·남은 기간은 현재 기록 그대로예요.</p>
            {([['진도', addP, setAddP, Math.min(100, Math.floor(r.progress) + addP)], ['정답률', addA, setAddA, Math.min(100, (r.accuracy ?? 0) + addA)]] as const).map(([lb, v, set, to]) => (
              <label key={lb} className="mt-5 block text-sm">
                <span className="flex justify-between font-semibold"><span>{lb} +{v}%p</span><span className="text-ink-mute">{to}%</span></span>
                <input type="range" min={0} max={30} value={v} onChange={(e) => set(Number(e.target.value))} className="mt-2 w-full accent-[rgb(var(--cobalt))]" aria-label={`${lb} 올리기`} />
              </label>
            ))}
            <div className="mt-6 flex items-end gap-3 rounded-2xl bg-cobalt-tint p-4">
              <div><div className="text-xs text-ink-soft">예상 지표(추정)</div><span className="num text-4xl font-extrabold text-cobalt">{sim ?? '–'}</span><span className="ml-0.5 font-bold text-cobalt">점</span></div>
              {sim != null && d.index.value != null && <span className="num pb-1 font-bold text-ink-soft">현재 {d.index.value}점 대비 {signed(sim - d.index.value, '점')}</span>}
            </div>
          </Card>
        </div>
      ) : (
        <Card className="mt-4 flex items-start gap-3 p-6">
          <Lock size={18} className="mt-0.5 shrink-0" aria-hidden />
          <p className="text-sm text-ink-soft">참가자 비교·상세 시뮬레이션은 플릿 부스터 패스에서 볼 수 있어요.</p>
        </Card>
      )}

      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        {premium ? (
          <><ButtonLink href={`/clear-management/${id}/test`} size="lg">실력 점검하기</ButtonLink><ButtonLink href={`/clear-management/${id}/strategy`} size="lg" variant="outline">학습전략 보기</ButtonLink></>
        ) : (
          <><ButtonLink href={`/clear-management/${id}/study`} size="lg" variant="dark">오늘 공부 하기</ButtonLink><ButtonLink href={`/clear-management/${id}`} size="lg" variant="outline">CLEAR 관리로</ButtonLink></>
        )}
      </div>
    </div>
  );
}
