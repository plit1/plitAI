'use client';
/** AI 학습전략 — 데모 v3.0 Dce (수치는 서버 규칙 GET /enrollments/:id/strategy) + 정식 AI 코칭(키 없으면 규칙 기반 기본 코칭). */
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { CheckCircle2, Lock } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { toast } from '@/lib/toast';
import { ErrorBox, Spinner } from '@/components/ui';
import { Button, ButtonLink, Card, Num, PageHead, cx } from '@/components/demo-ui';

interface Mission { id: string; title: string; minutes: number; done: boolean; priority?: boolean }
interface Strategy {
  daysLeft: number; weekMin: number; weekRequiredMin: number;
  gap: { deficit: number; days: number; extraPerDay: number; newRecommended: number; satisfied: boolean; key: string };
  weakest: { name: string; accuracy: number; gap: number; average: number } | null;
  pace: { remainingMin: number; perDayMin: number; totalHours: number };
  applied: { key: string } | null; upToDate: boolean; previewMissions: Mission[];
  clearMode: { available: boolean; started: boolean; allocation: { review: number; weak: number; past: number; total: number } };
}
interface Coach { message: string; source: 'AI' | 'RULES'; reason?: string; remainingToday: number }

export default function StrategyPage() {
  const { id } = useParams<{ id: string }>();
  const s = useApi<Strategy>(`/enrollments/${id}/strategy`);
  const [coach, setCoach] = useState<Coach | null>(null);
  const [busy, setBusy] = useState(false);
  const back = { href: `/clear-management/${id}`, label: 'CLEAR 관리' };

  if (s.loading && !s.data) return <Spinner />;
  if (s.error) return (
    <div className="mx-auto max-w-2xl">
      <PageHead title="AI 학습전략" back={back} />
      {s.error.code === 'PREMIUM_REQUIRED' ? (
        <Card className="flex flex-col items-start gap-3 p-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-night text-white"><Lock size={18} aria-hidden /></span>
          <p className="font-bold">AI 학습전략은 플릿 부스터 패스 전용이에요</p>
          <p className="text-sm text-ink-soft">{s.error.message} 취약과목 기반 계획 재설계와 D-7 CLEAR MODE가 포함돼요.</p>
          <Link className="text-sm font-semibold text-cobalt" href={`/dashboard/${id}`}>대시보드로</Link>
        </Card>
      ) : <ErrorBox message={s.error.message} onRetry={s.reload} />}
    </div>
  );
  const d = s.data!;
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try { await fn(); toast({ tone: 'clear', title: ok }); s.reload(); } catch (e) { toast({ tone: 'error', title: e instanceof ApiError ? e.message : '처리하지 못했어요.' }); } finally { setBusy(false); }
  };
  const askCoach = async () => { setBusy(true); try { setCoach(await api<Coach>(`/enrollments/${id}/coach`, { method: 'POST' })); } catch (e) { toast({ tone: 'error', title: e instanceof ApiError ? e.message : '코칭을 불러오지 못했어요.' }); } finally { setBusy(false); } };
  const a = d.clearMode.allocation, g = d.gap;
  const applied = d.applied?.key === g.key;
  const nothing = g.satisfied && !d.applied;
  const base = g.newRecommended - g.extraPerDay;
  const calc = [
    { label: '주간 최소', value: d.weekRequiredMin, unit: '분' }, { label: '최근 7일', value: d.weekMin, unit: '분' },
    { label: '부족', value: g.deficit, unit: '분', tone: g.deficit > 0 }, { label: '보충 기간', value: g.days, unit: '일' },
    { label: '하루 추가', value: `+${g.extraPerDay}`, unit: '분' },
  ];

  return (
    <div className="mx-auto max-w-3xl">
      <PageHead title="AI 학습전략" desc="취약한 부분을 찾아 학습계획을 다시 설계해요." back={back} />
      {d.clearMode.available && (
        <section className="mb-4 rounded-3xl bg-night p-6 text-white">
          <div className="flex items-center gap-2"><span className="num rounded-md bg-clear px-2 py-0.5 text-xs font-extrabold text-night">CLEAR MODE</span><span className="text-sm text-white/60">시험 D-{d.daysLeft} · 마지막 정리 배분</span></div>
          <div className="mt-5 grid grid-cols-3 gap-2">
            {([['오답복습 40%', a.review], ['취약과목 30%', a.weak], ['기출문제 30%', a.past]] as const).map(([lb, v]) => (
              <div key={lb} className="rounded-2xl bg-white/10 p-4"><div className="text-xs text-white/60">{lb}</div><Num value={v} unit="분" className="mt-1 block text-3xl text-clear" /></div>
            ))}
          </div>
          <p className="mt-3 text-sm text-white/60">{a.review} + {a.weak} + {a.past} = {a.total}분 (오늘 권장)</p>
          <Button variant="clear" size="lg" className="mt-5 w-full" disabled={busy || d.clearMode.started} onClick={() => act(() => api(`/enrollments/${id}/clear-mode`, { method: 'POST' }), 'CLEAR MODE 를 시작했어요.')}>{d.clearMode.started ? 'CLEAR MODE 진행 중' : 'CLEAR MODE 시작'}</Button>
        </section>
      )}

      <Card className="p-6">
        <p className="text-xl font-bold leading-snug">{g.satisfied ? '권장량을 채웠어요.' : `${d.weakest?.name ?? '취약과목'} 학습량을 늘려주세요.`}</p>
        {d.weakest && <p className="mt-2 text-sm text-ink-soft">{d.weakest.name} 정답률 {d.weakest.accuracy}% · 전체 평균 {d.weakest.average}% 대비 {d.weakest.gap}%p</p>}
        <ol className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-5" aria-label="학습 부족 계산">
          {calc.map((m) => (
            <li key={m.label} className={cx('rounded-2xl p-3', m.tone ? 'bg-risk-tint' : 'bg-paper')}><div className="text-xs text-ink-mute">{m.label}</div><Num value={m.value} unit={m.unit} className={cx('mt-1 block text-2xl', m.tone && 'text-risk')} /></li>
          ))}
        </ol>
        <div className="mt-6 flex flex-wrap items-end gap-4 rounded-2xl bg-cobalt-tint p-5">
          <div><div className="text-sm text-ink-soft">새 오늘 권장</div><Num value={g.newRecommended} unit="분" className="text-5xl text-cobalt" /></div>
          <div className="pb-1 text-sm text-ink-soft">기본 {base}분 {g.extraPerDay > 0 ? `+ ${g.extraPerDay}분` : '유지'}</div>
        </div>
        <h2 className="mt-8 font-bold">새 계획의 오늘 Mission</h2>
        <ul className="mt-3 space-y-2">
          {d.previewMissions.map((m) => (
            <li key={m.id} className="flex min-h-[48px] items-center gap-3 rounded-xl bg-paper px-4 text-sm">
              <CheckCircle2 size={18} className={m.priority ? 'text-risk' : 'text-ink-mute'} aria-hidden />
              <span className={cx('flex-1', m.done && 'text-ink-mute line-through')}>{m.title}</span>
              {m.priority && <span className="text-xs font-semibold text-cobalt">우선 배정</span>}
            </li>
          ))}
        </ul>
        <Button size="lg" className="mt-6 w-full" disabled={busy || d.upToDate || nothing} onClick={() => act(() => api(`/enrollments/${id}/strategy/apply`, { method: 'POST' }), 'AI 학습계획을 오늘 미션에 반영했어요.')}>
          {applied || d.upToDate ? '적용됨' : nothing ? '권장량을 채웠어요' : '새 계획 적용'}
        </Button>
        <p className="mt-3 text-center text-xs text-ink-mute">학습 기록으로 계산한 규칙 기반 전략이에요. 남은 {d.daysLeft}일 · 하루 필요 {d.pace.perDayMin}분 · 누적 {d.pace.totalHours}시간</p>
      </Card>

      <section className="mt-4 rounded-3xl bg-night p-6 text-white" aria-label="AI 코칭">
        <div className="flex items-center justify-between"><h2 className="num text-xs font-bold tracking-widest text-clear">AI COACH</h2>
          {coach && <span className="text-[11px] text-white/60">{coach.source === 'AI' ? `AI 코칭 · 오늘 남은 횟수 ${coach.remainingToday}` : coach.reason === 'DAILY_LIMIT' ? '오늘 AI 코칭 횟수를 다 썼어요 · 기본 코칭' : '기본 코칭'}</span>}</div>
        <p className="mt-2 min-h-[3rem] text-sm leading-relaxed" aria-live="polite">{coach ? coach.message : '오늘의 학습 기록을 바탕으로 코칭을 받아보세요.'}</p>
        <Button variant="clear" className="mt-3" disabled={busy} onClick={askCoach}>{busy ? '생성 중…' : '코칭 받기'}</Button>
        <p className="mt-2 text-[10px] text-white/50">수치는 PLIT 이 계산하고 AI 는 설명만 해요. 실제 합격 확률이 아니에요.</p>
      </section>

      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        <ButtonLink href={`/clear-management/${id}/study`} size="lg" variant="dark">오늘 공부 시작</ButtonLink>
        <ButtonLink href={`/dashboard/${id}`} size="lg" variant="outline">대시보드로</ButtonLink>
      </div>
    </div>
  );
}
