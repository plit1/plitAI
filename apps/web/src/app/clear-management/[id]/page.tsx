'use client';
/**
 * CLEAR 관리 — 데모 v3.0 fce(부스터) · SrFreeClearManagement(플릿런).
 * 부스터: 오늘 공부 · 실력 점검 · PLIT 도전 지표 · AI 학습전략/CLEAR MODE (전략 수치는 서버 GET /enrollments/:id/strategy).
 * 플릿런: 오늘 공부 · PLIT 도전 지표 2가지.
 */
import { useParams } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Lock } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { toast } from '@/lib/toast';
import { ErrorBox, Spinner } from '@/components/ui';
import { Button, ButtonLink, Num, PageHead, cx, dateLabel, minText } from '@/components/demo-ui';
import { Bar, RecordHead, isClearMode, todayPct, type Dash } from '@/components/record';

interface Strategy {
  gap: { deficit: number; days: number; extraPerDay: number; newRecommended: number; satisfied: boolean; key: string };
  weakest: { name: string; accuracy: number; gap: number; average: number } | null;
  applied: { key: string } | null;
  clearMode: { available: boolean; started: boolean; allocation: { review: number; weak: number; past: number; total: number } };
}

/** 데모 Ps — 번호 붙은 관리 카드 */
function Cat({ n, title, dark, children }: { n: string; title: string; dark?: boolean; children: ReactNode }) {
  return (
    <section className={cx('flex flex-col rounded-3xl p-6', dark ? 'bg-night text-white' : 'bg-surface')} aria-labelledby={`cat-${n}`}>
      <div className="flex items-center gap-2">
        <span className={cx('num flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold', dark ? 'bg-clear text-night' : 'bg-cobalt text-white')}>{n}</span>
        <h2 id={`cat-${n}`} className="text-lg font-bold">{title}</h2>
      </div>
      <div className="mt-5 flex flex-1 flex-col">{children}</div>
    </section>
  );
}

export default function ClearManagement() {
  const { id } = useParams<{ id: string }>();
  const { data: d, error, loading, reload } = useApi<Dash>(`/enrollments/${id}/dashboard`);
  const premium = d?.plan === 'PREMIUM';
  const { data: st, reload: reloadSt } = useApi<Strategy>(premium ? `/enrollments/${id}/strategy` : null);
  const [busy, setBusy] = useState(false);
  if (loading && !d) return <Spinner />;
  if (error || !d) return <ErrorBox message={error?.message ?? 'CLEAR 관리를 불러오지 못했어요.'} onRetry={reload} />;

  const r = d.record, rec = d.recommendedDailyMin, pct = todayPct(d);
  const remaining = Math.max(0, d.requiredTotalMin - r.totalMin);
  const perDay = Math.round(d.daysLeft > 0 ? remaining / d.daysLeft : remaining);
  const clearMode = isClearMode(d);
  const hasAcc = r.accuracy !== null;
  const failRisk = r.subjects.filter((s) => s.accuracy < 40).map((s) => s.name);
  const startClear = async () => {
    setBusy(true);
    try { await api(`/enrollments/${id}/clear-mode`, { method: 'POST' }); toast({ tone: 'clear', title: 'CLEAR MODE 시작', body: '오늘 미션을 마지막 정리용으로 바꿨어요.' }); reload(); reloadSt(); }
    catch (e) { toast({ tone: 'error', title: e instanceof ApiError ? e.message : 'CLEAR MODE 를 시작하지 못했어요.' }); }
    finally { setBusy(false); }
  };

  const study = (
    <Cat n="1" title="오늘 공부">
      <div className="flex items-end gap-3">
        <Num value={r.todayMin} unit="분" className="text-5xl" />
        <span className="pb-1 text-ink-soft">/ 오늘 권장 {rec}분</span>
        <span className="num ml-auto pb-1 text-2xl font-extrabold text-cobalt">{pct}%</span>
      </div>
      <div className="mt-3"><Bar value={pct} label="오늘 권장시간 진행률" /></div>
      <dl className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-paper p-4 text-sm">
        <div><dt className="text-xs text-ink-mute">오늘 Mission 권장</dt><dd className="mt-0.5 font-bold">{rec}분 <span className="font-normal text-ink-mute">(운영값)</span></dd></div>
        <div><dt className="text-xs text-ink-mute">남은 총량 기준 하루</dt><dd className="mt-0.5 font-bold">약 {minText(perDay)}</dd></div>
        <div className="col-span-2 text-xs text-ink-mute">
          {premium
            ? `전체 필요 ${d.requiredTotalMin / 60}시간 − 누적 ${Math.floor(r.totalMin / 60)}시간 = 남은 ${minText(remaining)}${d.daysLeft > 0 ? ` ÷ ${d.daysLeft}일` : ''}. 두 수치는 서로 다른 기준이에요.`
            : `Streak ${r.streak}일 · 누적 ${minText(r.totalMin)} · 진도 ${Math.floor(r.progress)}%`}
        </div>
      </dl>
      <div className="mt-auto pt-5"><ButtonLink href={`/clear-management/${id}/study`} size="lg" variant="dark" className="w-full">오늘 공부 시작</ButtonLink></div>
    </Cat>
  );
  const index = (
    <Cat n={premium ? '3' : '2'} title={d.index.label}>
      <div className="flex items-end gap-4">
        {d.index.value === null ? <span className="num text-3xl font-extrabold text-ink-mute">집계 중</span> : <Num value={d.index.value} unit="점" className="text-[80px] text-cobalt" />}
      </div>
      <ul className="mt-3 space-y-1 text-sm text-ink-soft">{d.index.explanation.slice(0, 3).map((x) => <li key={x}>· {x}</li>)}</ul>
      <p className="mt-3 text-xs leading-relaxed text-ink-mute">{d.index.disclaimer}</p>
    </Cat>
  );

  return (
    <div>
      <PageHead title="CLEAR 관리" desc={premium ? '오늘의 학습부터 PLIT 도전 지표까지 한 번에 관리하세요.' : '플릿런 챌린지는 오늘 공부와 PLIT 도전 지표 2가지를 관리해요.'} back={{ href: `/dashboard/${id}`, label: '챌린지 대시보드' }} />
      <RecordHead d={d} className="-mt-2 mb-6" />

      <section className="mb-4 rounded-3xl bg-surface p-6" aria-labelledby="ex-title">
        <h2 id="ex-title" className="text-lg font-bold">나의 시험정보</h2>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-ink-mute">회차</dt><dd>{d.cert.name} {d.round}</dd>
          <dt className="text-ink-mute">시험일</dt><dd>{dateLabel(d.examDate)}</dd>
        </dl>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {study}
        {premium && (
          <Cat n="2" title="실력 점검">
            <div className="grid grid-cols-2 gap-4">
              <div><div className="text-xs text-ink-mute">최근 정답률</div><Num value={r.accuracy ?? '–'} unit={hasAcc ? '%' : undefined} className="mt-1 block text-5xl" /></div>
              <div><div className="text-xs text-ink-mute">예상점수</div><Num value={r.expectedScore ?? '–'} unit={hasAcc ? '점' : undefined} className="mt-1 block text-5xl" /></div>
            </div>
            {hasAcc ? (
              <div className="mt-4 flex flex-wrap gap-2 text-sm">
                <span className={cx('rounded-lg px-3 py-1 font-semibold', (r.expectedScore ?? 0) >= 60 ? 'bg-clear-tint text-clear-deep' : 'bg-gold-tint text-gold')}>{(r.expectedScore ?? 0) >= 60 ? '합격권' : '합격권까지 조금 더'}</span>
                <span className={cx('rounded-lg px-3 py-1 font-semibold', failRisk.length ? 'bg-risk-tint text-risk' : 'bg-paper text-ink-soft')}>{failRisk.length ? `과락 위험 · ${failRisk.join(', ')}` : '과락 위험 없음'}</span>
              </div>
            ) : <p className="mt-4 text-sm text-ink-soft">아직 점검 기록이 없어요. 20문항으로 현재 실력을 확인해보세요.</p>}
            {hasAcc && st?.weakest && (
              <div className="mt-4 rounded-2xl bg-risk-tint p-4 text-sm">
                <div className="text-xs font-semibold text-risk">취약과목</div>
                <div className="mt-1 font-bold">{st.weakest.name} {st.weakest.accuracy}% · 전체 평균 {st.weakest.average}% 대비 {st.weakest.gap}%p</div>
              </div>
            )}
            <div className="mt-auto pt-5"><ButtonLink href={`/quiz/${id}`} size="lg" className="w-full">{clearMode ? 'FINAL CLEAR TEST 시작' : 'QUICK TEST 시작'}</ButtonLink></div>
          </Cat>
        )}
        {index}
        {premium && (clearMode ? (
          <Cat n="4" title="CLEAR MODE" dark>
            <p className="text-sm text-white/70">시험 D-7. 오늘 권장 {rec}분을 마지막 정리용으로 다시 나눴어요.</p>
            {st && (
              <>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {([['오답복습', st.clearMode.allocation.review, '40%'], ['취약과목', st.clearMode.allocation.weak, '30%'], ['기출문제', st.clearMode.allocation.past, '30%']] as const).map(([lb, v, p]) => (
                    <div key={lb} className="rounded-2xl bg-white/10 p-3"><div className="text-xs text-white/60">{lb} {p}</div><Num value={v} unit="분" className="mt-1 block text-3xl text-clear" /></div>
                  ))}
                </div>
                <div className="mt-2 text-right text-xs text-white/50">합계 {st.clearMode.allocation.total}분</div>
              </>
            )}
            <div className="mt-auto pt-5"><Button variant="clear" size="lg" className="w-full" disabled={busy || r.clearModeStarted} onClick={startClear}>{r.clearModeStarted ? 'CLEAR MODE 진행 중' : 'CLEAR MODE 시작'}</Button></div>
          </Cat>
        ) : (
          <Cat n="4" title="AI 학습전략">
            {st ? (
              <>
                <p className="text-[17px] font-bold leading-snug">{st.gap.satisfied ? '권장량을 채웠어요. 지금 루틴을 유지하세요.' : `${st.weakest?.name ?? '취약과목'} 학습량을 늘려주세요.`}</p>
                <p className="mt-2 text-sm text-ink-soft">{st.gap.satisfied ? `오늘 권장은 기본 ${st.gap.newRecommended}분이에요.` : `최근 7일 ${r.weekMin}분 · 주간 최소 대비 ${st.gap.deficit}분 부족 → ${st.gap.days}일간 하루 +${st.gap.extraPerDay}분`}</p>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-sm text-ink-mute">새 권장</span><Num value={st.gap.newRecommended} unit="분" className="text-4xl" />
                  {st.applied?.key === st.gap.key && <span className="text-sm font-semibold text-clear-deep">적용됨</span>}
                </div>
                <p className="mt-3 text-xs text-ink-mute">학습 기록으로 계산한 규칙 기반 전략이에요.</p>
              </>
            ) : <p className="text-sm text-ink-mute">전략을 계산하고 있어요…</p>}
            <div className="mt-auto pt-5"><ButtonLink href={`/strategy/${id}`} size="lg" variant="outline" className="w-full">학습전략 보기</ButtonLink></div>
          </Cat>
        ))}
        {!premium && (
          <section className="flex flex-col items-start gap-3 rounded-3xl bg-surface p-6 md:col-span-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-night text-white"><Lock size={18} aria-hidden /></span>
            <p className="font-bold">실력 점검·AI 학습전략은 플릿 부스터 패스 전용이에요</p>
            <p className="text-sm text-ink-soft">QUICK TEST, 취약과목 기반 계획 재설계와 D-7 CLEAR MODE가 포함돼요. 현재 플릿런 챌린지로 참여 중이에요.</p>
          </section>
        )}
      </div>
    </div>
  );
}
