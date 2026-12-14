'use client';
/** 오늘 공부 — 데모 v3.0 Rce. 타이머는 서버 세션(시작·일시정지·계속·완료·취소)으로 기록, 새로고침해도 이어진다. 데모의 '1시간 완료' 시연 버튼은 넣지 않는다. */
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Check, Pause, Play, X } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { toast } from '@/lib/toast';
import { ErrorBox, Spinner } from '@/components/ui';
import { Button, Num, PageHead, cx } from '@/components/demo-ui';
import { Bar, RecordHead, clock, todayPct, type Dash, type Session } from '@/components/record';

interface Done { minutes: number; xp: number; missionCleared: string | null; streak: number; levelUp: number | null }

export default function StudyPage() {
  const { id } = useParams<{ id: string }>();
  const { data: d, error, loading, reload } = useApi<Dash>(`/enrollments/${id}/dashboard`);
  const [session, setSession] = useState<Session | null>(null);
  const [base, setBase] = useState(Date.now());
  const [, setTick] = useState(0);
  const [err, setErr] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (d) { setSession(d.openSession); setBase(Date.now()); } }, [d]);
  const running = session?.status === 'RUNNING';
  useEffect(() => { if (!running) return; const t = setInterval(() => setTick((x) => x + 1), 250); return () => clearInterval(t); }, [running]);

  if (loading && !d) return <Spinner />;
  if (error || !d) return <ErrorBox message={error?.message ?? '기록을 불러오지 못했어요.'} onRetry={reload} />;

  const elapsed = session ? session.elapsedSec + (running ? Math.floor((Date.now() - base) / 1000) : 0) : 0;
  const next = d.record.missions.find((m) => !m.done);
  const pct = todayPct(d);
  const run = async (fn: () => Promise<Session | null>) => {
    setErr(''); setBusy(true);
    try { const s = await fn(); setSession(s); setBase(Date.now()); } catch (e) { setErr(e instanceof ApiError ? e.message : '처리하지 못했어요.'); } finally { setBusy(false); }
  };
  const complete = async () => {
    if (!session) return; setErr(''); setBusy(true);
    try {
      const r = await api<Done>(`/sessions/${session.id}/complete`, { method: 'POST' });
      const msg = `Mission CLEAR! ${r.minutes}분 기록 · +${r.xp}XP${r.missionCleared ? ` · ${r.missionCleared}` : ''}${r.levelUp ? ` · 메이트가 Lv.${r.levelUp} 로 진화했어요!` : ''}`;
      setDone(msg); toast({ tone: 'clear', title: 'Mission CLEAR!', body: `${r.minutes}분 기록 · +${r.xp}XP` });
      setSession(null); reload();
    } catch (e) { setErr(e instanceof ApiError ? e.message : '기록하지 못했어요.'); } finally { setBusy(false); }
  };
  const ghost = 'min-w-[140px] !border-white/20 !bg-transparent !text-white';

  return (
    <div className="mx-auto max-w-2xl">
      <PageHead title="오늘 공부" back={{ href: `/clear-management/${id}`, label: 'CLEAR 관리' }} />
      <RecordHead d={d} className="-mt-2 mb-6" />

      <section className="rounded-3xl bg-night p-6 text-center text-white md:p-10">
        <div className="text-sm text-white/60">{session ? (running ? '공부 중' : '일시정지됨') : '공부를 시작하면 시간이 기록돼요'}</div>
        <div className={cx('num num-x mt-3 text-[clamp(52px,16vw,104px)] leading-none', running ? 'text-clear' : 'text-white')} role="timer" aria-live="off" aria-label={`경과 시간 ${clock(elapsed)}`}>{clock(elapsed)}</div>
        {next && <div className="mt-4 text-sm text-white/70">지금 Mission · {next.title}</div>}
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          {!session && <Button variant="clear" size="lg" className="min-w-[200px]" disabled={busy} onClick={() => { setDone(null); run(() => api(`/enrollments/${id}/sessions`, { method: 'POST' })); }}><Play size={18} aria-hidden /> 시작</Button>}
          {running && <Button variant="outline" size="lg" className={ghost} disabled={busy} onClick={() => run(() => api(`/sessions/${session!.id}/pause`, { method: 'POST' }))}><Pause size={18} aria-hidden /> 일시정지</Button>}
          {session && !running && <Button variant="outline" size="lg" className={ghost} disabled={busy} onClick={() => run(() => api(`/sessions/${session.id}/resume`, { method: 'POST' }))}><Play size={18} aria-hidden /> 계속</Button>}
          {session && <Button variant="clear" size="lg" className="min-w-[140px]" disabled={busy} onClick={complete}><Check size={16} aria-hidden /> 공부 완료</Button>}
        </div>
        {session && (
          <button type="button" disabled={busy} onClick={() => run(async () => { await api(`/sessions/${session.id}/cancel`, { method: 'POST' }); return null; })} className="mt-3 inline-flex min-h-[44px] items-center gap-1 text-sm text-white/50 hover:text-white">
            <X size={14} aria-hidden /> 기록하지 않고 종료
          </button>
        )}
        {err && <p role="alert" className="mt-4 font-semibold text-risk">{err}</p>}
        {done && <p role="status" className="mt-4 rounded-xl bg-clear px-4 py-3 text-sm font-bold text-night">{done}</p>}
        <p className="mt-4 text-xs text-white/40">새로고침해도 타이머가 이어져요. 1분 미만은 기록되지 않아요.</p>
      </section>

      <section className="mt-4 rounded-3xl bg-surface p-6">
        <div className="flex items-end gap-3">
          <div><div className="text-xs text-ink-mute">오늘 완료</div><Num value={d.record.todayMin} unit="분" className="text-4xl" /></div>
          <span className="pb-1 text-ink-soft">/ 권장 {d.recommendedDailyMin}분</span>
          <span className="num ml-auto pb-1 text-xl font-extrabold text-cobalt">{pct}%</span>
        </div>
        <div className="mt-3"><Bar value={pct} label="오늘 권장시간 진행률" /></div>
        <div className="mt-5 grid grid-cols-3 gap-3 text-center text-sm">
          <div className="rounded-xl bg-paper p-3"><div className="text-xs text-ink-mute">진도</div><div className="num mt-1 text-xl font-extrabold" data-testid="progress">{d.record.progress}%</div></div>
          <div className="rounded-xl bg-paper p-3"><div className="text-xs text-ink-mute">Streak</div><div className="num mt-1 text-xl font-extrabold">{d.record.streak}일</div></div>
          <div className="rounded-xl bg-paper p-3"><div className="text-xs text-ink-mute">PLIT 도전 지표 (추정)</div><div className="num mt-1 text-xl font-extrabold">{d.index.value === null ? '–' : `${d.index.value}점`}</div></div>
        </div>
      </section>
    </div>
  );
}
