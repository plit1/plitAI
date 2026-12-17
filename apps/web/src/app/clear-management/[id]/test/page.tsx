'use client';
/**
 * QUICK TEST / FINAL CLEAR TEST — 데모 v3.0 zce·Fce. 한 문항씩 풀고 서버가 채점(정답은 제출 뒤에만 내려옴).
 * 데모의 '정답 자동 채우기' 시연 버튼은 넣지 않는다.
 */
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { ErrorBox, Spinner } from '@/components/ui';
import { Button, ButtonLink, Num, PageHead, cx } from '@/components/demo-ui';
import { Bar } from '@/components/record';

interface Item { no: number; id: string; subject: string; prompt: string; options: string[]; answer?: number; chosen?: number | null; correct?: boolean; explanation?: string | null }
interface Result { correct: number; total: number; accuracy: number; expectedScore: number; passZone: boolean; failRisk: boolean; failRiskSubjects: string[]; indexBefore: number | null; indexAfter: number | null; subjects: { name: string; accuracy: number }[] }
interface Attempt { id: string; kind: 'QUICK' | 'FINAL'; title: string; total: number; notice: string | null; items: Item[]; submittedAt: string | null; result: Result | null }

export default function TestPage() {
  const { id } = useParams<{ id: string }>();
  const [a, setA] = useState<Attempt | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [cur, setCur] = useState(0);
  const [error, setError] = useState<ApiError | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const start = async () => {
    setError(null); setMsg(''); setCur(0); setAnswers({});
    try { setA(await api<Attempt>(`/enrollments/${id}/quiz`, { method: 'POST' })); }
    catch (e) { setError(e instanceof ApiError ? e : new ApiError(0, 'NETWORK', '불러오지 못했어요.')); }
  };
  useEffect(() => { start(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return (
    <div className="mx-auto max-w-2xl">
      <PageHead title="QUICK TEST" back={{ href: `/clear-management/${id}`, label: 'CLEAR 관리' }} />
      <ErrorBox message={error.message} />
      {error.code === 'PREMIUM_REQUIRED' && <p className="mt-3 text-sm">QUICK TEST 는 플릿 부스터 패스 전용이에요. <Link className="font-semibold text-cobalt" href={`/dashboard/${id}`}>대시보드로</Link></p>}
    </div>
  );
  if (!a) return <Spinner label="문항 준비 중" />;

  const title = a.kind === 'FINAL' ? 'FINAL CLEAR TEST' : 'QUICK TEST';
  const answered = Object.keys(answers).length;
  const missing = a.items.filter((i) => answers[i.id] === undefined).map((i) => i.no);
  const q = a.items[cur];
  const submit = async () => {
    if (missing.length) { setMsg(`아직 ${missing.length}문항이 남았어요: ${missing.join(', ')}번`); setCur(missing[0] - 1); return; }
    setBusy(true); setMsg('');
    try { setA(await api<Attempt>(`/quiz-attempts/${a.id}/submit`, { method: 'POST', json: { answers } })); window.scrollTo({ top: 0 }); }
    catch (e) { setMsg(e instanceof ApiError ? e.message : '제출하지 못했어요.'); } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHead title={title} back={{ href: `/clear-management/${id}`, label: 'CLEAR 관리' }} />
      {a.result ? <ResultView a={a} title={title} id={id} onRetry={start} /> : (
        <>
          {a.notice && <p className="mb-4 rounded-xl border border-dashed border-gold px-4 py-2 text-sm font-semibold text-gold">{a.notice}</p>}
          {a.kind === 'FINAL' && <p className="mb-4 rounded-xl bg-clear-tint px-4 py-2 text-sm font-semibold text-clear-deep">시험 D-7 이하라 QUICK TEST가 FINAL CLEAR TEST로 바뀌었어요.</p>}
          <div className="mb-3 flex items-center justify-between text-sm">
            <span className="font-semibold"><span className="num text-xl font-extrabold">{cur + 1}</span> / {a.items.length}</span>
            <span className="text-ink-soft">응답 {answered} · 미응답 {a.items.length - answered}</span>
          </div>
          <Bar value={(answered / a.items.length) * 100} label="응답 진행률" />
          <section className="mt-5 rounded-3xl bg-surface p-6" aria-labelledby="q-prompt">
            <div className="text-xs font-semibold text-cobalt">{q.subject}</div>
            <h2 id="q-prompt" className="mt-2 text-lg font-bold leading-snug">{q.prompt}</h2>
            <div role="radiogroup" aria-labelledby="q-prompt" className="mt-5 space-y-2">
              {q.options.map((o, j) => {
                const on = answers[q.id] === j;
                return (
                  <button key={j} type="button" role="radio" aria-checked={on} onClick={() => { setAnswers((x) => ({ ...x, [q.id]: j })); setMsg(''); }}
                    className={cx('flex min-h-[52px] w-full items-center gap-3 rounded-xl border-2 px-4 text-left text-[15px] transition', on ? 'border-cobalt bg-cobalt-tint font-semibold' : 'border-ink-line hover:border-ink-mute')}>
                    <span className={cx('num flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold', on ? 'bg-cobalt text-white' : 'bg-paper text-ink-soft')}>{j + 1}</span>{o}
                  </button>
                );
              })}
            </div>
            <div className="mt-6 flex gap-2">
              <Button variant="outline" disabled={cur === 0} onClick={() => setCur((x) => x - 1)} aria-label="이전 문항"><ChevronLeft size={18} aria-hidden /> 이전</Button>
              {cur < a.items.length - 1
                ? <Button className="ml-auto" onClick={() => setCur((x) => x + 1)} aria-label="다음 문항">다음 <ChevronRight size={18} aria-hidden /></Button>
                : <Button className="ml-auto" variant="dark" disabled={busy} onClick={submit}>시험 제출</Button>}
            </div>
          </section>
          <nav aria-label="문항 바로가기" className="mt-4 grid grid-cols-10 gap-1.5">
            {a.items.map((it, j) => (
              <button key={it.id} type="button" onClick={() => setCur(j)} aria-label={`${j + 1}번 ${answers[it.id] === undefined ? '미응답' : '응답함'}`} aria-current={j === cur ? 'step' : undefined}
                className={cx('num flex h-11 items-center justify-center rounded-lg text-sm font-bold', j === cur && 'ring-2 ring-ink', answers[it.id] === undefined ? 'bg-surface text-ink-mute' : 'bg-cobalt text-white')}>{j + 1}</button>
            ))}
          </nav>
          {msg && <p role="alert" className="mt-4 rounded-xl bg-risk-tint p-3 text-sm font-semibold text-risk">{msg}</p>}
          <Button size="lg" variant="dark" className="mt-4 w-full" disabled={busy} onClick={submit}>{busy ? '채점 중…' : missing.length ? `시험 제출 (미응답 ${missing.length})` : '시험 제출'}</Button>
        </>
      )}
    </div>
  );
}

/** 데모 Fce — 결과 */
function ResultView({ a, title, id, onRetry }: { a: Attempt; title: string; id: string; onRetry: () => void }) {
  const r = a.result!;
  const weak = r.subjects.length ? r.subjects.reduce((x, y) => (y.accuracy < x.accuracy ? y : x)) : null;
  const diff = r.indexBefore != null && r.indexAfter != null ? r.indexAfter - r.indexBefore : null;
  return (
    <div>
      <section className="rounded-3xl bg-night p-6 text-white md:p-8" aria-label="채점 결과">
        <div className="text-sm text-white/60">{title} 결과</div>
        <div className="mt-3 flex flex-wrap items-end gap-x-8 gap-y-4">
          <div><div className="text-xs text-white/50">정답</div><Num value={`${r.correct}/${r.total}`} className="text-5xl" /></div>
          <div><div className="text-xs text-white/50">정답률</div><Num value={r.accuracy} unit="%" className="text-5xl" /></div>
          <div><div className="text-xs text-white/50">예상점수</div><Num value={r.expectedScore} unit="점" className="text-5xl text-clear" /></div>
        </div>
        <div className="mt-5 flex flex-wrap gap-2 text-sm">
          <span className={cx('rounded-lg px-3 py-1 font-bold', r.passZone ? 'bg-clear text-night' : 'bg-cobalt text-white')}>{r.passZone ? '합격권' : '합격권 미달'}</span>
          <span className={cx('rounded-lg px-3 py-1 font-bold', r.failRisk ? 'bg-risk text-white' : 'bg-white/10')}>{r.failRisk ? `과락 위험 · ${r.failRiskSubjects.join(', ')}` : '과락 위험 없음'}</span>
        </div>
        {r.indexBefore != null && r.indexAfter != null && (
          <div className="mt-6 rounded-2xl bg-white/10 p-4">
            <div className="text-sm text-white/60">PLIT 도전 지표 (추정) 재계산</div>
            <div className="num mt-1 text-2xl font-extrabold">{r.indexBefore}점 → <span className="text-clear">{r.indexAfter}점</span>
              <span className={cx('ml-2 text-base', (diff ?? 0) >= 0 ? 'text-clear' : 'text-risk')}>{(diff ?? 0) >= 0 ? '+' : ''}{diff}점</span></div>
          </div>
        )}
        <p className="mt-4 text-xs text-white/40">예시 문항 기준 결과예요. 공식 시험 결과나 합격 여부를 뜻하지 않아요.</p>
      </section>
      <h2 className="mb-3 mt-8 text-lg font-bold">과목별 결과</h2>
      <div className="rounded-3xl bg-surface p-6">
        <ul className="space-y-4">
          {r.subjects.map((s) => (
            <li key={s.name}>
              <div className="mb-1.5 flex justify-between text-sm"><span className="font-semibold">{s.name} {weak?.name === s.name && <span className="ml-1 text-xs font-bold text-risk">취약</span>}</span><span className={cx('num font-bold', s.accuracy < 40 && 'text-risk')}>{s.accuracy}%</span></div>
              <Bar value={s.accuracy} tone={s.accuracy < 40 || weak?.name === s.name ? 'risk' : 'cobalt'} marker={r.accuracy} label={`${s.name} 정답률`} />
            </li>
          ))}
        </ul>
        {weak && <p className="mt-5 rounded-xl bg-risk-tint p-3 text-sm font-semibold text-risk">취약과목: {weak.name} · 전체 {r.accuracy}% 대비 {weak.accuracy - r.accuracy}%p</p>}
      </div>
      <h2 className="mb-3 mt-8 text-lg font-bold">문항별 확인</h2>
      <ol className="space-y-2">
        {a.items.map((i) => (
          <li key={i.id} className={cx('rounded-2xl border-2 bg-surface p-4 text-sm', i.correct ? 'border-clear/60' : 'border-risk/40')}>
            <div className="font-semibold"><span className="text-ink-mute">{i.no}.</span> {i.prompt} <span className={cx('ml-1 text-xs font-bold', i.correct ? 'text-clear-deep' : 'text-risk')}>{i.correct ? '정답' : '오답'}</span></div>
            <div className="mt-1 text-ink-soft">정답: {i.answer != null ? i.options[i.answer] : '–'}{!i.correct && i.chosen != null && ` · 내 답: ${i.options[i.chosen]}`}</div>
            {i.explanation && <p className="mt-1 text-xs text-ink-mute">{i.explanation}</p>}
          </li>
        ))}
      </ol>
      <div className="mt-6 grid gap-2 sm:grid-cols-3">
        <ButtonLink href={`/clear-management/${id}/analysis`} size="lg">PLIT 도전 지표 보기</ButtonLink>
        <ButtonLink href={`/clear-management/${id}/strategy`} size="lg" variant="outline">학습전략 보기</ButtonLink>
        <Button size="lg" variant="ghost" onClick={onRetry}>새 시험 풀기</Button>
      </div>
    </div>
  );
}
