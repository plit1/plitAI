'use client';
/**
 * 내 자격증 찾기 v3.0 (데모 AfFinderPage): 꿈으로 찾기(기본) · ?mode=search 직접 검색 · ?mode=ai 취향 AI 추천 5단계 → TOP 5.
 * 시연용 시나리오 버튼·외부 AI 문장 다듬기는 넣지 않음 (D-060, 기본 설명만).
 */
import { Compass, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { CertIcon } from '@/components/cert-art';
import { Button, ButtonLink, CHALLENGE_TYPE, cx, Difficulty, PageHead } from '@/components/demo-ui';
import { CertDetail, CertRecord, Options, ResultCard, TopItem, track, useFavorites, VerifyBadge, WeightKey } from '@/components/finder';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';

export default function Page() { return <Suspense><Finder /></Suspense>; }

function Finder() {
  const qs = useSearchParams(), mode = qs.get('mode') ?? '';
  useEffect(() => { window.scrollTo(0, 0); }, [mode]);
  if (mode === 'ai') return <AiFlow edit={qs.get('edit') ?? ''} />;
  if (mode === 'search') return <SearchMode q0={qs.get('q')?.slice(0, 50) ?? ''} />;
  return <Landing />;
}

// ───────── 꿈으로 찾기 (데모 gce) ─────────
interface Roadmap { title: string; steps: { stage: string; stageLabel: string; reason: string; need: string; use: string; cert: { id: string; name: string; field: string; difficulty: number; challengeType: string }; offering: { id: string } | null }[] }

function Dream({ aux }: { aux?: React.ReactNode }) {
  const opts = useApi<Options>('/finder/options');
  const [text, setText] = useState(''), [asked, setAsked] = useState(''), [hint, setHint] = useState(false);
  const [res, setRes] = useState<{ roadmap: Roadmap | null; supported: string[] } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const go = async (q: string) => {
    const t = q.trim();
    if (!t) return;
    setText(t); setAsked(t);
    try { setRes(await api(`/finder/dream?q=${encodeURIComponent(t.slice(0, 50))}`)); } catch { setRes({ roadmap: null, supported: opts.data?.dreamSupported ?? [] }); }
  };
  return (
    <div className="mx-auto max-w-4xl">
      <section className="pt-4 text-center md:pt-10" aria-labelledby="finder-title">
        <p className="num text-[13px] font-bold tracking-[0.14em] text-sprout md:text-[15px]">DREAM FIRST, CERTIFICATE NEXT</p>
        <span className="mt-3 inline-flex rounded-full bg-mint-tint px-4 py-1.5 text-xs font-bold text-mint md:text-sm">누구나 무료 · 로그인 없이</span>
        <h1 id="finder-title" className="mt-5 text-[clamp(26px,8vw,36px)] font-extrabold leading-[1.25] tracking-[-0.045em] md:text-[56px]" style={{ fontFamily: "'Noto Sans KR', 'IBM Plex Sans KR', system-ui, sans-serif" }}>
          자격증 말고,<br /><span className="text-mint">당신의 꿈을 알려주세요.</span>
        </h1>
        <p className="mt-4 text-[15px] text-ink-soft md:text-lg">내가 하고 싶은 일에서 출발하는 취업·창업 로드맵</p>
        <form role="search" className="mt-8 md:mt-10" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) { setHint(true); input.current?.focus(); return; } setHint(false); go(text); }}>
          <div className="flex items-center gap-2 rounded-2xl border-2 border-mint bg-surface p-2 pl-4 transition-shadow focus-within:shadow-[0_0_0_5px_rgb(var(--mint)/0.15)] md:pl-6">
            <label htmlFor="finder-input" className="sr-only">하고 싶은 일</label>
            <input id="finder-input" ref={input} value={text} maxLength={50} onChange={(e) => { setText(e.target.value); setHint(false); }} placeholder="예: 카페를 창업하고 싶어요" aria-describedby={hint ? 'finder-hint' : undefined}
              className="h-12 w-full min-w-0 bg-transparent text-[16px] outline-none placeholder:text-ink-mute focus-visible:outline-none md:h-14 md:text-[17px]" />
            <button type="submit" className="flex min-h-[48px] shrink-0 items-center gap-1 rounded-xl bg-mint px-4 text-[15px] font-bold text-white transition hover:brightness-95 md:min-h-[56px] md:px-6">
              <span className="hidden sm:inline">내 로드맵 찾기</span><span className="sm:hidden">찾기</span> <span aria-hidden>↗</span>
            </button>
          </div>
        </form>
        {hint && <p id="finder-hint" role="alert" className="mt-2 text-sm font-semibold text-mint">하고 싶은 일을 입력하거나 아래 예시를 눌러보세요.</p>}
        <div className="mt-4 flex flex-wrap justify-center gap-2" role="group" aria-label="예시 목표">
          {(opts.data?.dreamExamples ?? []).map((d) => (
            <button key={d} type="button" onClick={() => go(d)} aria-pressed={asked === d} className={cx('min-h-[40px] rounded-full px-4 text-sm font-medium transition', asked === d ? 'bg-mint text-white' : 'bg-ink/[0.06] text-ink-soft hover:bg-ink/10')}>
              {d} <span aria-hidden>↗</span>
            </button>
          ))}
        </div>
        {aux}
      </section>
      {res && !res.roadmap && (
        <div className="mt-8 rounded-3xl bg-surface p-6" role="status">
          <p className="font-bold">‘{asked}’은 아직 추천하지 않는 분야예요</p>
          <p className="mt-1 text-sm text-ink-soft">현재 지원하는 분야에서 골라보세요.</p>
          <div className="mt-4 flex flex-wrap gap-2">{res.supported.map((d) => <Button key={d} size="sm" variant="outline" onClick={() => go(d)}>{d}</Button>)}</div>
        </div>
      )}
      {res?.roadmap && (
        <section className="mt-14" aria-label={`${res.roadmap.title} 커리어 로드맵`}>
          <h2 className="text-xl font-bold">{res.roadmap.title} 로드맵</h2>
          <ol className="relative mt-6 space-y-4 pl-8">
            <span className="absolute bottom-6 left-[11px] top-3 w-[2px] bg-ink-line" aria-hidden />
            <li className="relative">
              <span className="absolute -left-8 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-paper" aria-hidden><Compass size={13} /></span>
              <div className="text-xs font-bold text-ink-mute">CURRENT</div>
              <div className="mt-1 font-semibold">지금 · “{asked}”</div>
            </li>
            {res.roadmap.steps.map((d, f) => (
              <li key={d.stage} className="relative">
                <span className={cx('num absolute -left-8 top-5 flex h-6 w-6 items-center justify-center rounded-full text-xs font-extrabold', f === 0 ? 'bg-mint text-white' : 'bg-mint-tint text-mint')} aria-hidden>{f + 1}</span>
                <article className="rounded-3xl bg-surface p-5">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold"><span className="text-mint">{d.stage}</span><span className="text-ink-mute">· {d.stageLabel}</span></div>
                  <div className="mt-3 flex items-center gap-3">
                    <CertIcon cert={d.cert} />
                    <div className="min-w-0">
                      <h3 className="text-lg font-bold">{d.cert.name}</h3>
                      <div className="flex items-center gap-2 text-xs text-ink-soft"><Difficulty level={d.cert.difficulty} /> {CHALLENGE_TYPE[d.cert.challengeType] ?? ''}</div>
                    </div>
                  </div>
                  <p className="mt-3 text-[15px]">{d.reason}</p>
                  <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                    <div className="rounded-xl bg-paper p-3"><dt className="text-xs text-ink-mute">필요성</dt><dd className="mt-0.5 font-semibold">{d.need}</dd></div>
                    <div className="rounded-xl bg-paper p-3"><dt className="text-xs text-ink-mute">활용 목적</dt><dd className="mt-0.5 font-semibold">{d.use}</dd></div>
                  </dl>
                  {d.offering && <ButtonLink href={`/challenges/${d.offering.id}`} variant={f === 0 ? 'primary' : 'outline'} className="mt-4 w-full sm:w-auto">챌린지 살펴보기</ButtonLink>}
                  <Link href={`/jobs/cert/${d.cert.id}`} className="mt-3 block text-sm font-semibold text-cobalt">{d.cert.name} 관련 채용공고 보기 ›</Link>
                </article>
              </li>
            ))}
            <li className="relative">
              <span className="absolute -left-8 top-1 h-6 w-6 rounded-full border-2 border-dashed border-ink-mute bg-paper" aria-hidden />
              <div className="text-xs font-bold text-ink-mute">NEXT LEVEL</div>
              <div className="mt-1 text-sm text-ink-soft">세 단계를 CLEAR하면 다음 목표를 다시 추천해드려요.</div>
            </li>
          </ol>
        </section>
      )}
      <p className="mt-10 rounded-xl bg-surface p-4 text-xs text-ink-mute">규칙 기반 예시 추천입니다. 입력한 키워드와 미리 정한 분야 규칙을 매칭한 결과예요.</p>
    </div>
  );
}

function Landing() {
  const router = useRouter(); const { me } = useAuth();
  const saved = useApi<{ items: unknown[] }>(me ? '/me/finder/saved' : null);
  const aux = (
    <aside className="af-taste" aria-labelledby="af-taste-t">
      <span className="af-taste-ic" aria-hidden><Sparkles size={20} /></span>
      <div className="af-taste-body">
        <p className="af-taste-t" id="af-taste-t">취향저격 AI 자격증 추천<span className="af-new">NEW</span></p>
        <p className="af-taste-d">아직 하고 싶은 일을 모르겠다면? MBTI, 관심사, 전공 등 나의 취향을 알려주고 어울리는 자격증을 찾아보세요.</p>
      </div>
      <div className="af-taste-act">
        <button type="button" className="af-taste-cta" onClick={() => { track('entry_ai'); router.push('/finder?mode=ai'); }}>내 취향으로 자격증 찾기 →</button>
        {(saved.data?.items.length ?? 0) > 0 && <Link href="/my" className="af-link af-small">지난 추천 결과 보기 ›</Link>}
      </div>
    </aside>
  );
  return (
    <div className="af-wrap">
      <Dream aux={aux} />
      <p className="af-foot">
        자격증 이름으로 바로 찾고 싶다면 <Link href="/finder?mode=search" className="af-link-mute" onClick={() => track('entry_search')}>직접 자격증 검색하기</Link><br />
        PLIT 추천은 내부 매칭 결과이며 실제 합격률·직업 적성검사 결과가 아니에요.
        {me && me.role !== 'USER' && <> <Link href="/admin/finder" className="af-link-mute">관리자 · 추천 설정</Link></>}
      </p>
    </div>
  );
}

// ───────── 직접 검색 ─────────
function SearchMode({ q0 }: { q0: string }) {
  const [q, setQ] = useState(q0), [open, setOpen] = useState<string | null>(null);
  const [hits, setHits] = useState<{ by: string; record: CertRecord }[] | null>(null);
  useEffect(() => {
    const t = q.trim();
    if (!t) { setHits(null); return; }
    const h = setTimeout(() => { api<{ items: { by: string; record: CertRecord }[] }>(`/finder/search?q=${encodeURIComponent(t.slice(0, 50))}`).then((r) => setHits(r.items)).catch(() => setHits([])); }, 200);
    return () => clearTimeout(h);
  }, [q]);
  return (
    <div className="af-wrap">
      <PageHead title="직접 자격증 검색하기" desc="자격증명·직업명으로 찾거나, 아래에서 하고 싶은 일로 로드맵을 받아보세요." back={{ href: '/finder', label: '내 자격증 찾기' }} />
      <div className="af-search af-search-lg" role="search">
        <label htmlFor="af-q" className="sr-only">자격증명 또는 직업명</label>
        <input id="af-q" value={q} maxLength={50} onChange={(e) => setQ(e.target.value)} placeholder="자격증명·직업명 (예: 전기기사, 요양, 카페)" autoFocus={!q0} />
      </div>
      {q.trim() && hits && (
        <section className="af-results-s" aria-live="polite" aria-label="검색 결과">
          {hits.length === 0 ? <p className="af-empty">‘{q}’와 일치하는 자격증이 없어요. AI 추천이나 아래 로드맵을 이용해 보세요.</p> : hits.map(({ by, record: rec }) => {
            const isOpen = open === rec.certId;
            return (
              <article key={rec.certId} className="af-srow">
                <div className="af-srow-main">
                  <CertIcon cert={{ id: rec.certId, name: rec.name, field: rec.field }} size={40} />
                  <div className="af-grow">
                    <strong>{rec.name}</strong>
                    <div className="af-meta"><span className="af-badge af-b-cls">{rec.qualificationType}</span><VerifyBadge rec={rec} /><span className="af-fine">{by} 일치</span></div>
                  </div>
                </div>
                <div className="af-actions">
                  <button type="button" className="af-btn" onClick={() => setOpen(isOpen ? null : rec.certId)} aria-expanded={isOpen}>{isOpen ? '접기' : '상세보기'}</button>
                  {rec.offering && <Link href={`/challenges/${rec.offering.id}`} className="af-btn af-btn-p">챌린지 보기</Link>}
                  <Link href={`/jobs/cert/${rec.certId}`} className="af-btn">취업하기</Link>
                </div>
                {isOpen && <CertDetail rec={rec} />}
              </article>
            );
          })}
        </section>
      )}
      <div className="af-divider"><span>하고 싶은 일로 찾기 · 로드맵</span></div>
      <Dream />
    </div>
  );
}

// ───────── 취향 AI 추천 (5단계) ─────────
interface Inp { mbti: string; social: string; variety: string; interests: Record<string, number>; region: string; edu: string; majors: string[]; status: string; held: string[]; goal: string; hours: string; period: string; exp: string; eligOk: string }
const EMPTY: Inp = { mbti: '', social: '', variety: '', interests: {}, region: '', edu: '', majors: [], status: '', held: [], goal: '', hours: '', period: '', exp: '', eligOk: '' };
const STEPS = ['나의 성향', '관심사·취향', '개인 배경', '목표', '준비 조건'];
interface Result { runId: string; starter: boolean; noMatch: string[]; eff: Record<WeightKey, number>; summary: string; mbti: string | null; top: TopItem[] }

function AiFlow({ edit }: { edit: string }) {
  const opts = useApi<Options>('/finder/options');
  const { me } = useAuth();
  const [inp, setInp] = useState<Inp>(EMPTY), [step, setStep] = useState(edit === 'goal' ? 3 : 0);
  const [res, setRes] = useState<Result | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  useEffect(() => {
    if (!edit || !me) return; // 목표 변경: 마지막 저장 입력을 불러와 수정
    api<{ items: { input: Partial<Inp> }[] }>('/me/finder/saved').then((r) => { if (r.items[0]) setInp({ ...EMPTY, ...r.items[0].input }); }).catch(() => undefined);
  }, [edit, me]);
  const up = (p: Partial<Inp>) => setInp((x) => ({ ...x, ...p }));
  const run = async () => {
    setBusy(true); setErr('');
    try { setRes(await api<Result>('/finder/recommend', { method: 'POST', json: inp })); window.scrollTo(0, 0); }
    catch (e) { setErr(e instanceof ApiError ? e.message : '잠시 후 다시 시도해주세요.'); }
    finally { setBusy(false); }
  };
  if (res && opts.data) return <ResultView res={res} inp={inp} opts={opts.data} onEdit={() => { setRes(null); setStep(0); }} onRetry={() => { setRes(null); setInp(EMPTY); setStep(0); }} />;
  const o = opts.data, pct = Math.round(((step + 1) / STEPS.length) * 100);
  return (
    <div className="af-wrap af-narrow">
      <PageHead title="취향저격 AI 자격증 추천" desc="모든 질문은 선택이에요. 모르면 건너뛰어도 추천이 동작해요." back={{ href: '/finder', label: '내 자격증 찾기' }} />
      <div className="af-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`${STEPS.length}단계 중 ${step + 1}단계`}><span style={{ width: `${pct}%` }} /></div>
      <ol className="af-steps">
        {STEPS.map((s, i) => <li key={s} className={cx(i === step && 'is-cur', i < step && 'is-done')}><button type="button" onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined}><b>STEP {i + 1}</b><span>{s}</span></button></li>)}
      </ol>
      <section className="af-card" aria-labelledby="af-step-h">
        <h2 id="af-step-h" className="af-h2">STEP {step + 1}. {STEPS[step]}</h2>
        {!o ? <p className="af-fine">불러오는 중…</p> : (
          <>
            {step === 0 && <Step1 inp={inp} up={up} o={o} />}
            {step === 1 && <Step2 inp={inp} up={up} o={o} />}
            {step === 2 && <Step3 inp={inp} up={up} o={o} />}
            {step === 3 && <Step4 inp={inp} up={up} o={o} />}
            {step === 4 && <Step5 inp={inp} up={up} o={o} />}
          </>
        )}
      </section>
      {err && <p role="alert" className="mt-3 text-sm font-semibold text-risk">{err}</p>}
      <div className="af-nav">
        <Button variant="outline" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>이전</Button>
        <div className="af-nav-r">
          {step < 4 && <button type="button" className="af-skip" onClick={() => setStep((s) => s + 1)}>건너뛰기</button>}
          {step < 4 ? <Button onClick={() => setStep((s) => s + 1)}>다음</Button> : <Button onClick={run} disabled={busy}>{busy ? '추천 계산 중…' : '추천 TOP 5 보기'}</Button>}
        </div>
      </div>
      {step >= 1 && step < 4 && <button type="button" className="af-quick" onClick={run} disabled={busy}>지금까지 입력으로 바로 추천받기 ›</button>}
      <details className="af-privacy">
        <summary>입력 정보는 어떻게 쓰이나요?</summary>
        <ul>
          <li>MBTI·관심사·전공·지역(시·도 단위)은 자격증 추천과 설명에만 사용해요. 상세 주소는 받지 않아요.</li>
          <li>MBTI는 설명 참고용이며 점수 계산이나 자격증 제외 기준으로 쓰지 않아요.</li>
          <li>지역은 취업·창업 기회 탐색에만 써요.</li>
          <li>추천 기록에는 MBTI·지역·학력·현재 상태를 남기지 않고, 누가 받았는지도 연결하지 않아요.</li>
          <li>결과 저장은 로그인 후 직접 선택할 때만 계정에 저장되고, 마이페이지에서 언제든 삭제할 수 있어요. 탈퇴하면 함께 삭제돼요.</li>
          <li>입력 정보를 기업·제휴사에 전달하지 않아요.</li>
        </ul>
      </details>
    </div>
  );
}

type StepProps = { inp: Inp; up: (p: Partial<Inp>) => void; o: Options };
function Q({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return <fieldset className="af-q"><legend>{title}</legend>{hint && <p className="af-hint">{hint}</p>}{children}</fieldset>;
}
function C({ on, onClick, children, label }: { on: boolean; onClick: () => void; children: React.ReactNode; label?: string }) {
  return <button type="button" className={cx('af-chip', on && 'is-on')} aria-pressed={on} aria-label={label} onClick={onClick}>{children}</button>;
}
const toggle = (cur: string, v: string) => (cur === v ? '' : v);

function Step1({ inp, up, o }: StepProps) {
  return (
    <>
      <Q title="MBTI" hint="설명 참고용이에요. 추천 점수에는 반영하지 않아요.">
        <div className="af-grid4">{o.mbti.map((m) => <C key={m} on={inp.mbti === m} onClick={() => up({ mbti: toggle(inp.mbti, m) })}>{m}</C>)}</div>
        <div className="af-row"><C on={inp.mbti === ''} onClick={() => up({ mbti: '' })}>모름 · 건너뛰기</C></div>
      </Q>
      <Q title="어떤 일이 더 끌리나요?">
        <div className="af-row">{[['people', '사람과 소통하는 일'], ['solo', '혼자 집중하는 일'], ['any', '상관없어요']].map(([v, l]) => <C key={v} on={inp.social === v} onClick={() => up({ social: toggle(inp.social, v) })}>{l}</C>)}</div>
      </Q>
      <Q title="어떤 업무 방식을 선호하나요?">
        <div className="af-row">{[['routine', '체계적인 반복 업무'], ['variety', '다양한 변화가 있는 업무'], ['any', '상관없어요']].map(([v, l]) => <C key={v} on={inp.variety === v} onClick={() => up({ variety: toggle(inp.variety, v) })}>{l}</C>)}</div>
      </Q>
    </>
  );
}
function Step2({ inp, up, o }: StepProps) {
  const sel = inp.interests, name = Object.fromEntries(o.interests);
  const tog = (t: string) => { const n = { ...sel }; if (n[t]) delete n[t]; else n[t] = 2; up({ interests: n }); };
  return (
    <>
      <Q title="관심 있는 분야를 모두 골라주세요" hint="복수 선택 · 고른 뒤 아래에서 관심도를 조절할 수 있어요.">
        <div className="af-grid3">{o.interests.map(([t, l]) => <C key={t} on={!!sel[t]} onClick={() => tog(t)}>{l}</C>)}</div>
      </Q>
      {Object.keys(sel).length > 0 && (
        <Q title="관심도">
          <ul className="af-levels">
            {Object.keys(sel).map((t) => (
              <li key={t}>
                <span>{name[t]}</span>
                <div className="af-seg" role="group" aria-label={`${name[t]} 관심도`}>
                  {([[1, '보통'], [2, '높음'], [3, '최고']] as [number, string][]).map(([v, l]) => <button key={v} type="button" aria-pressed={sel[t] === v} className={cx(sel[t] === v && 'is-on')} onClick={() => up({ interests: { ...sel, [t]: v } })}>{l}</button>)}
                </div>
              </li>
            ))}
          </ul>
        </Q>
      )}
    </>
  );
}
function Step3({ inp, up, o }: StepProps) {
  const [hq, setHq] = useState(''), [hits, setHits] = useState<{ id: string; name: string }[]>([]), [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => {
    const t = hq.trim();
    if (!t) { setHits([]); return; }
    const h = setTimeout(() => { api<{ items: { id: string; name: string }[] }>(`/certifications?q=${encodeURIComponent(t.slice(0, 50))}&take=20`).then((r) => setHits(r.items.filter((c) => !inp.held.includes(c.id)).slice(0, 6))).catch(() => setHits([])); }, 200);
    return () => clearTimeout(h);
  }, [hq, inp.held]);
  const tm = (m: string) => up({ majors: inp.majors.includes(m) ? inp.majors.filter((x) => x !== m) : [...inp.majors, m] });
  return (
    <>
      <Q title="거주·활동 지역 (시·도)" hint="취업·창업 기회 탐색에만 사용해요.">
        <select className="af-select" value={inp.region} onChange={(e) => up({ region: e.target.value })} aria-label="시·도">
          <option value="">선택 안 함</option>{o.regions.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </Q>
      <Q title="학력·교육 단계"><div className="af-row">{o.edu.map((e) => <C key={e} on={inp.edu === e} onClick={() => up({ edu: toggle(inp.edu, e) })}>{e}</C>)}</div></Q>
      <Q title="전공 또는 관심 학문" hint="전공이 없어도 괜찮아요. 고르지 않으면 이 항목 가중치는 다른 항목에 나눠져요.">
        <div className="af-grid3">{o.majors.map(([m, l]) => <C key={m} on={inp.majors.includes(m)} onClick={() => tm(m)}>{l}</C>)}</div>
      </Q>
      <Q title="현재 상태"><div className="af-row">{o.status.map((s) => <C key={s} on={inp.status === s} onClick={() => up({ status: toggle(inp.status, s) })}>{s}</C>)}</div></Q>
      <Q title="이미 가진 자격증 (선택)" hint="보유 자격증은 추천에서 빼고, 같은 분야 자격은 기초 지식으로 반영해요.">
        <input className="af-input" value={hq} maxLength={50} onChange={(e) => setHq(e.target.value)} placeholder="자격증명 검색" aria-label="보유 자격증 검색" />
        {hits.length > 0 && <div className="af-row">{hits.map((c) => <button key={c.id} type="button" className="af-chip" onClick={() => { up({ held: [...inp.held, c.id] }); setNames((n) => ({ ...n, [c.id]: c.name })); setHq(''); }}>+ {c.name}</button>)}</div>}
        {inp.held.length > 0 && <div className="af-row">{inp.held.map((id) => <button key={id} type="button" className="af-chip is-on" aria-label={`${names[id] ?? id} 삭제`} onClick={() => up({ held: inp.held.filter((x) => x !== id) })}>{names[id] ?? id} ✕</button>)}</div>}
      </Q>
    </>
  );
}
const GOAL_DESC: Record<string, string> = { job: '관련 직무·채용공고로 연결', change: '새 직무로 옮길 준비', startup: '창업 업종·지원사업으로 연결', self: '배우고 성장하는 즐거움', explore: '아직 정하지 못했어요' };
function Step4({ inp, up, o }: StepProps) {
  return (
    <Q title="자격증으로 이루고 싶은 목표는?">
      <div className="af-goals">
        {o.goals.map(([g, l]) => <button key={g} type="button" className={cx('af-goal', inp.goal === g && 'is-on')} aria-pressed={inp.goal === g} onClick={() => up({ goal: toggle(inp.goal, g) })}><strong>{l}</strong><small>{GOAL_DESC[g]}</small></button>)}
      </div>
    </Q>
  );
}
function Step5({ inp, up, o }: StepProps) {
  return (
    <>
      <Q title="주간 학습 가능 시간"><div className="af-row">{o.hours.map(([v, l]) => <C key={v} on={inp.hours === v} onClick={() => up({ hours: toggle(inp.hours, v) })}>{l}</C>)}</div></Q>
      <Q title="희망 준비 기간"><div className="af-row">{o.period.map(([v, l]) => <C key={v} on={inp.period === v} onClick={() => up({ period: toggle(inp.period, v) })}>{l}</C>)}</div></Q>
      <Q title="준비 경험"><div className="af-row">{o.exp.map((v) => <C key={v} on={inp.exp === v} onClick={() => up({ exp: toggle(inp.exp, v) })}>{v}</C>)}</div></Q>
      <Q title="기사·산업기사 응시자격(관련학과 졸업·경력 등)을 갖췄나요?" hint="‘아니요’여도 제외하지 않고 순위만 조정하며, 공식 확인 링크를 보여드려요.">
        <div className="af-row">{[['yes', '예'], ['unknown', '잘 모르겠어요'], ['no', '아니요']].map(([v, l]) => <C key={v} on={inp.eligOk === v} onClick={() => up({ eligOk: toggle(inp.eligOk, v) })}>{l}</C>)}</div>
      </Q>
    </>
  );
}

// ───────── 추천 결과 ─────────
function ResultView({ res, inp, opts, onEdit, onRetry }: { res: Result; inp: Inp; opts: Options; onEdit: () => void; onRetry: () => void }) {
  const { me } = useAuth(); const fav = useFavorites();
  const [saved, setSaved] = useState<'idle' | 'busy' | 'done'>('idle'), [err, setErr] = useState('');
  const name = Object.fromEntries(opts.interests);
  const effTxt = (Object.keys(opts.weightLabels) as WeightKey[]).filter((k) => res.eff[k] > 0).map((k) => `${opts.weightLabels[k]} ${Math.round(res.eff[k] * 100)}%`).join(' · ');
  const save = async () => {
    setSaved('busy'); setErr('');
    try { await api('/me/finder/saved', { method: 'POST', json: { input: inp } }); setSaved('done'); }
    catch (e) { setSaved('idle'); setErr(e instanceof ApiError ? e.message : '잠시 후 다시 시도해주세요.'); }
  };
  return (
    <div className="af-wrap af-narrow">
      <PageHead title="나에게 맞는 자격증 TOP 5" desc={res.summary} back={{ href: '/finder', label: '내 자격증 찾기' }} />
      <p className="af-disclaimer" role="note">플릿 추천 적합도는 내부 매칭 점수이며 실제 합격률·직업 적성검사 결과가 아닙니다</p>
      <div className="af-legend">
        <span className="af-badge af-b-ok">공식 출처 연결</span><span>시행기관 명칭·공식 사이트 확인</span>
        <span className="af-badge af-b-demo">공식 확인 필요</span><span>민간자격 등록번호 미확인</span>
      </div>
      {res.starter && !res.noMatch.length && <p className="af-note">입력한 정보가 없어 입문 난이도·참여 인원 기준으로 추천했어요. 관심사나 목표를 고르면 더 정확해져요.</p>}
      {res.noMatch.length > 0 && <p className="af-note">현재 자격증 DB에 「{res.noMatch.map((x) => name[x]).join('·')}」 분야 자격증이 없어 {res.starter ? '입문 난이도·참여 인원' : '다른 응답'} 기준으로 추천했어요.</p>}
      {!res.starter && <p className="af-fine af-mb">반영 가중치 · {effTxt}{res.mbti ? ` · MBTI(${res.mbti})는 설명 참고용으로만 사용` : ''}</p>}
      <ol className="af-cards" aria-label="추천 자격증 TOP 5">
        {res.top.map((row, i) => <ResultCard key={row.certId} i={i} row={row} runId={res.runId} fav={fav.ids ? fav.ids.includes(row.certId) : null} onFav={() => fav.toggle(row.certId)} />)}
      </ol>
      <div className="af-ai-box"><p>추천 이유는 자격증 DB 태그로 만든 기본 설명이에요 (외부 AI 미사용).</p></div>
      <div className="af-save">
        {!me ? (
          <><p>결과를 저장하려면 로그인해 주세요. 저장은 선택이며 마이페이지에서 삭제할 수 있어요.</p><ButtonLink size="sm" href={`/login?next=${encodeURIComponent('/finder?mode=ai')}`}>로그인하고 저장</ButtonLink></>
        ) : saved === 'done' ? (
          <p role="status">저장했어요. <Link href="/my" className="af-link">마이페이지에서 보기 ›</Link></p>
        ) : (
          <><p>결과를 내 계정에 저장할까요? 저장은 선택이며 마이페이지에서 삭제할 수 있어요.</p><Button size="sm" onClick={save} disabled={saved === 'busy'}>추천 결과 저장</Button></>
        )}
        {err && <p role="alert" className="text-sm text-risk">{err}</p>}
      </div>
      <div className="af-nav">
        <Button variant="outline" onClick={onEdit}>입력 수정</Button>
        <Button variant="outline" onClick={onRetry}>다시 검사하기</Button>
      </div>
    </div>
  );
}
