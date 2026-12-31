'use client';
/** 챌린지 대시보드 — 데모 v3.0 pce 와 같은 구성. 숫자는 모두 서버 기록 (D-059: 실제 데이터만). */
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { CheckCircle2, Circle, Flame, Lock, PartyPopper, Play } from 'lucide-react';
import { useApi } from '@/lib/use-api';
import { ErrorBox, Spinner } from '@/components/ui';
import { ButtonLink, Card, Num, PageHead, Tag, cx, dLabel, minText, type TagTone } from '@/components/demo-ui';
import { Bar, RecordHead, isClearMode, isEnded, todayPct, type Dash } from '@/components/record';
import { GxPetArt } from '@/components/pet-art';

export default function Dashboard() {
  const { id } = useParams<{ id: string }>();
  const { data: d, error, loading, reload } = useApi<Dash>(`/enrollments/${id}/dashboard`);
  if (loading && !d) return <Spinner />;
  if (error || !d) return <ErrorBox message={error?.message ?? '대시보드를 불러오지 못했어요.'} onRetry={reload} />;
  const r = d.record;
  const fresh = r.totalMin === 0;
  const ended = isEnded(d);
  const approved = d.verification === 'APPROVED';
  const pct = todayPct(d);

  return (
    <div>
      <PageHead title="챌린지 대시보드" back={{ href: '/my-challenges', label: '내 챌린지' }} />

      <section className="relative overflow-hidden rounded-3xl bg-night p-6 text-white md:p-8">
        <RecordHead d={d} onDark />
        <div className="mt-6 grid gap-6 md:grid-cols-[auto_1fr_auto] md:items-end">
          <div>
            <div className="text-sm text-white/60">{ended ? '시험이 끝났어요' : '시험까지'}</div>
            <div className="num num-x mt-1 text-[64px] leading-none text-clear md:text-[88px]">{dLabel(d.daysLeft)}</div>
          </div>
          <div className="md:px-6">
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-white/60">현재 진도</span>
              <span><Num value={Math.floor(r.progress)} unit="%" className="text-2xl" /> <span className="text-white/50">/ 권장 {d.recommendedProgress}%</span></span>
            </div>
            <div className="mt-2"><Bar value={r.progress} marker={d.recommendedProgress} tone="clear" label="현재 진도" onDark /></div>
          </div>
          <div className="md:text-right">
            <div className="text-sm text-white/60">{d.index.label}</div>
            {d.index.value === null ? <div className="num mt-1 text-2xl font-extrabold text-white/70">집계 중</div> : <Num value={d.index.value} unit="점" className="text-[56px]" />}
          </div>
        </div>
        <p className="mt-5 text-[11px] leading-relaxed text-white/50">{d.index.disclaimer}</p>
      </section>

      {fresh && (
        <div className="mt-4 rounded-2xl border border-dashed border-cobalt bg-cobalt-tint p-4 text-sm">
          <b>챌린지를 시작했어요.</b> 진도 0%, 공부시간 0분부터 출발해요. 오늘 공부를 시작하면 PLIT이 기록을 쌓기 시작해요.
        </div>
      )}
      {ended && (
        <Card className="mt-4 flex flex-wrap items-center gap-4 border-2 border-clear">
          <PartyPopper className="text-clear-deep" size={28} aria-hidden />
          <div className="min-w-0 flex-1">
            <div className="font-bold">{approved ? '합격이 승인됐어요' : '시험이 끝났어요. 결과를 인증해주세요'}</div>
            <div className="text-sm text-ink-soft">{approved ? '보상 지급이 완료됐어요.' : '승인되면 포인트가 지급돼요.'}</div>
          </div>
          <ButtonLink href={`/verify/${id}`} variant="clear">{approved ? '인증 결과 보기' : '합격 인증하기'}</ButtonLink>
        </Card>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <WinLossCard d={d} />
        <MateCard d={d} />
      </div>

      <Card className="mt-4 flex flex-col gap-4 md:flex-row md:items-center">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-bold">스터디룸</h2><Tag>플릿런·플릿 부스터 패스 공용</Tag></div>
          <p className="mt-1 text-sm text-ink-soft">{d.cert.name} {d.round} 참여자 전용 채팅·공지·게시판이에요.</p>
        </div>
        <ButtonLink href={`/study-room/${d.offeringId}`} size="lg" variant="dark" className="md:w-48">스터디룸 입장</ButtonLink>
      </Card>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">오늘 해야 할 일</h2>
            {isClearMode(d) && <span className="num rounded-md bg-clear px-2 py-0.5 text-xs font-bold text-night">CLEAR MODE</span>}
          </div>
          <div className="mt-4 flex items-end gap-4">
            <div><div className="text-xs text-ink-mute">오늘 학습</div><Num value={r.todayMin} unit="분" className="text-4xl" /></div>
            <div className="pb-1 text-ink-soft">/ 권장 <b className="text-ink">{d.recommendedDailyMin}분</b></div>
            <div className="ml-auto pb-1 text-right"><span className="num text-2xl font-extrabold text-cobalt">{pct}%</span></div>
          </div>
          <div className="mt-3"><Bar value={pct} label="오늘 권장시간 달성률" /></div>
          <ul className="mt-6 space-y-2">
            {r.missions.map((m) => (
              <li key={m.id} className={cx('flex min-h-[52px] items-center gap-3 rounded-xl px-4', m.done ? 'bg-clear-tint' : 'bg-paper')}>
                {m.done ? <CheckCircle2 size={20} className="shrink-0 text-clear-deep" aria-hidden /> : <Circle size={20} className="shrink-0 text-ink-mute" aria-hidden />}
                <span className={cx('flex-1 text-sm', m.done && 'text-ink-soft line-through')}>{m.title}</span>
                {m.done ? <span className="num text-xs font-bold text-clear-deep">CLEAR</span> : m.priority && <span className="text-xs font-semibold text-cobalt">우선</span>}
              </li>
            ))}
          </ul>
          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            <ButtonLink href={`/clear-management/${id}/study`} size="lg" variant="dark"><Play size={18} aria-hidden /> 오늘 공부 시작</ButtonLink>
            <ButtonLink href={`/clear-management/${id}`} size="lg">CLEAR 관리 보기</ButtonLink>
          </div>
        </Card>
        <div className="grid grid-cols-2 gap-4 self-start">
          <Card><div className="flex items-center gap-1 text-xs text-ink-mute"><Flame size={14} className="text-cobalt" aria-hidden /> Streak</div><Num value={r.streak} unit="일" className="mt-2 block text-3xl" /></Card>
          <Card><div className="text-xs text-ink-mute">누적 공부</div><Num value={Math.floor(r.totalMin / 60)} unit="시간" className="mt-2 block text-3xl" /></Card>
          <Card><div className="text-xs text-ink-mute">정답률</div><Num value={r.accuracy ?? '–'} unit={r.accuracy === null ? undefined : '%'} className="mt-2 block text-3xl" /></Card>
          <Card><div className="text-xs text-ink-mute">예상점수</div><Num value={r.expectedScore ?? '–'} unit={r.expectedScore === null ? undefined : '점'} className="mt-2 block text-3xl" /></Card>
          <Card className="col-span-2">
            <div className="text-xs text-ink-mute">최근 7일 공부</div>
            <div className="mt-2 flex items-baseline gap-2"><Num value={r.weekMin} unit="분" className="text-3xl" /><span className="text-sm text-ink-soft">/ 주간 최소 {d.weekRequiredMin}분 · {minText(r.weekMin)}</span></div>
            <div className="mt-3"><Bar value={(r.weekMin / d.weekRequiredMin) * 100} tone={r.weekMin >= d.weekRequiredMin ? 'clear' : 'cobalt'} label="주간 최소 달성률" /></div>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ── 학습량 승부 (데모 GxWinLossCard) — 서버 competitionView 결과만 표시 ── */
const WIN_TONE = {
  WIN: { cls: 'bg-clear text-night', line: '챌린지 평균보다 10% 넘게 더 공부했어요' },
  DRAW: { cls: 'bg-night text-white', line: '챌린지 평균과 ±10% 이내로 비슷해요' },
  LOSE: { cls: 'bg-risk text-white', line: '챌린지 평균보다 10% 넘게 덜 공부했어요' },
} as const;
const REASON: Record<string, string> = {
  COLLECTING: '챌린지 데이터 수집 중', ZERO_AVERAGE: '비교 불가 · 챌린지 평균 0분', NEEDS_OBSERVATION: '관찰 기간 부족',
  NOT_PARTICIPANT: '챌린지 참여 후 비교 가능', NO_DATA: '집계 데이터 없음',
};
const am = (m: number | null | undefined) => (m == null ? 'N/A' : `${Math.round(m).toLocaleString()}분`);
const signed = (x: number | null, u = '') => (x == null ? '–' : `${x > 0 ? '+' : ''}${x}${u}`);

function WinLossCard({ d }: { d: Dash }) {
  const c = d.comparison, w = c.wdl, premium = d.plan === 'PREMIUM', id = d.enrollmentId;
  const [open, setOpen] = useState(false);
  const reasonText = (r: string | null) =>
    r === 'COLLECTING' ? `집계 대상 ${c.sample}명 · 최근 7일 전체 관찰 ${c.fullSample}명이에요. 최소 ${c.minSample}명이 모이면 순위·승패가 열려요. 임의 값으로 채우지 않아요.`
      : r === 'ZERO_AVERAGE' ? '최근 7일 챌린지 평균이 0분이라 0으로 나눌 수 없어요. 승패를 임의로 만들지 않아요.'
        : r === 'NEEDS_OBSERVATION' ? (c.note ?? '기록이 더 쌓이면 비교해요. 가입 전 기간은 0분으로 치지 않아요.')
          : r === 'NOT_PARTICIPANT' ? '이 회차 챌린지에 참여하면 내 학습 기록으로 비교해요.' : '비교할 수 있는 데이터가 없어요.';
  const my = c.myAvg7, avg = c.groupAvg7, mx = Math.max(1, my ?? 0, avg ?? 0) * 1.25;
  const study = `/clear-management/${id}/study`;
  return (
    <Card className="flex flex-col" >
      <section data-testid="comparison" className="flex flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-bold">학습량 승부</h2><span className="text-xs text-ink-mute">나 vs 같은 회차·같은 챌린지 평균 · 최근 7일 일평균</span></div>
        {w.status === 'UNAVAILABLE' ? (
          <div className="mt-4 flex flex-1 flex-col">
            <div className="rounded-2xl bg-paper p-4"><div className="font-bold">{REASON[w.reason ?? 'NO_DATA'] ?? REASON.NO_DATA}</div><p className="mt-1 text-sm text-ink-soft">{reasonText(w.reason)}</p></div>
            <p className="mt-3 text-sm text-ink-soft">오늘 나 {am(d.record.todayMin)}{my !== null && ` · 최근 7일 일평균 ${am(my)}`}</p>
            <div className="mt-auto pt-4"><ButtonLink href={study} variant="outline" className="w-full">오늘 공부 이어가기</ButtonLink></div>
          </div>
        ) : (
          <div className="mt-4 flex flex-1 flex-col">
            <div className="flex items-center gap-3">
              <span className={cx('num num-x rounded-xl px-3 py-1 text-2xl leading-none', WIN_TONE[w.status].cls)}>{w.status}</span>
              <div className="min-w-0">
                <div className="num text-2xl font-extrabold leading-none">{signed(w.gapPct, '%')}<span className="ml-2 text-base font-bold text-ink-soft">{signed(w.gapMin, '분')}/일</span></div>
                <div className="mt-1 text-sm text-ink-soft">{WIN_TONE[w.status].line}</div>
              </div>
            </div>
            <div className="mt-5 space-y-3">
              {[{ label: '나 · 최근 7일 일평균', value: my, mine: true }, { label: `챌린지 평균 · 7일 관찰 참가자 ${c.fullSample.toLocaleString()}명`, value: avg, mine: false }].map((f) => (
                <div key={f.label}>
                  <div className="mb-1 flex justify-between text-sm"><span className={f.mine ? 'font-semibold' : 'text-ink-soft'}>{f.label}</span><span className="num font-extrabold">{am(f.value)}</span></div>
                  <div className="h-3 w-full rounded-full bg-ink/10" role="img" aria-label={`${f.label} ${am(f.value)}`}><div className={cx('h-3 rounded-full', f.mine ? 'bg-cobalt' : 'bg-ink-mute')} style={{ width: `${Math.min(100, ((f.value ?? 0) / mx) * 100)}%` }} /></div>
                </div>
              ))}
            </div>
            {c.today && (
              <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-paper p-3 text-center">
                {([['오늘 나', am(c.today.me)], ['오늘 전체 평균', am(c.today.allAvg), '0분 포함'], ['오늘 활동자 평균', am(c.today.activeAvg), `${c.today.active.toLocaleString()}명`]] as const).map(([lb, val, sub]) => (
                  <div key={lb}><div className="text-[11px] text-ink-mute">{lb}</div><div className="num font-extrabold">{val}</div>{sub && <div className="text-[10px] text-ink-mute">{sub}</div>}</div>
                ))}
              </div>
            )}
            <p className="mt-3 text-xs text-ink-mute">집계 대상 {c.sample.toLocaleString()}명 (플릿런·플릿 부스터 패스 포함)</p>
            <div className="mt-4">
              {w.status === 'LOSE' ? <ButtonLink href={study} variant="dark" className="w-full"><Play size={16} aria-hidden /> 15분 학습해 격차 줄이기</ButtonLink>
                : w.status === 'DRAW' ? (premium ? <ButtonLink href={`/clear-management/${id}/test`} className="w-full">QUICK TEST로 앞서가기</ButtonLink> : <ButtonLink href={study} className="w-full">오늘 공부로 앞서가기</ButtonLink>)
                  : <ButtonLink href={study} variant="outline" className="w-full">오늘 공부로 리드 지키기</ButtonLink>}
            </div>
            {premium ? (
              <div className="mt-3">
                <button type="button" aria-expanded={open} onClick={() => setOpen((x) => !x)} className="flex min-h-[44px] w-full items-center justify-between rounded-xl bg-paper px-4 text-sm font-semibold">
                  <span><Tag tone="dark">플릿 부스터 패스</Tag> 상세 비교 · 순위</span><span className="text-ink-mute" aria-hidden>{open ? '−' : '+'}</span>
                </button>
                {open && (
                  <div className="mt-2 grid grid-cols-3 gap-2 text-center text-sm">
                    {([['오늘', c.ranks?.today], ['최근 7일', c.ranks?.recent7], ['누적 (참고)', c.ranks?.cumulative]] as const).map(([lb, rk]) => (
                      <div key={lb} className="rounded-xl bg-paper p-3"><div className="text-[11px] text-ink-mute">{lb}</div><div className="num font-extrabold">{rk ? `${rk.rank}위` : '–'}</div>{rk && <div className="text-[10px] text-ink-mute">{rk.of}명 중</div>}</div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-3 flex items-start gap-2 rounded-xl bg-paper p-3 text-sm text-ink-soft"><Lock size={16} className="mt-0.5 shrink-0" aria-hidden /><span>순위 비교는 플릿 부스터 패스에서 볼 수 있어요. 플릿런에서는 챌린지 평균과 승패를 보여드려요.</span></div>
            )}
          </div>
        )}
        <details className="mt-3 rounded-xl bg-paper p-3 text-xs text-ink-soft">
          <summary className="min-h-[32px] cursor-pointer font-semibold">계산 기준 보기</summary>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            <li>비교 모집단: 같은 자격증 · 같은 시험 회차 · 같은 챌린지의 플릿런·플릿 부스터 패스 참가자 전체. 다른 회차 기록은 섞지 않아요.</li>
            <li>승패: 내 최근 7일 일평균이 챌린지 평균보다 {c.winPct}% 초과 높으면 WIN, ±{c.winPct}% 이내 DRAW, {c.winPct}% 초과 낮으면 LOSE.</li>
            <li>최근 7일 평균 = 최근 7개 달력일 총 학습시간 ÷ 7. 챌린지 평균은 7일 전체를 관찰한 참가자만 포함해요.</li>
            <li>당일 전체 평균은 기록이 없는 참가자를 0분으로 포함하고, 활동자 평균은 0분보다 많이 공부한 참가자만 포함해요.</li>
            <li>최소 비교 인원 {c.minSample}명 미만이면 순위·승패를 숨겨요.</li>
          </ul>
        </details>
        <p className="mt-3 text-[11px] leading-relaxed text-ink-mute">PLIT에 기록된 같은 회차·같은 챌린지 내부 학습 기록만 사용해요. 승패는 상금·보상·합격 포인트와 연결되지 않아요.</p>
      </section>
    </Card>
  );
}

/* ── 공부 메이트 (데모 GxPetCompanionCard) — GET /me/mate ── */
interface Mate {
  adopted: boolean; pet: { species: 'DOG' | 'CAT'; name: string; costume: string } | null; xp: number; level: number;
  stage: { label: string }; progress: { pct: number; to: number | null; toNext: number; lockedByClear: boolean };
  condition: { key: 'GREAT' | 'GOOD' | 'TIRED' | 'SLEEPY'; label: string; message: string };
}
const COND: Record<Mate['condition']['key'], { tone: TagTone; mark: string }> = { GREAT: { tone: 'clear', mark: '✦' }, GOOD: { tone: 'cobalt', mark: '●' }, TIRED: { tone: 'gold', mark: '◐' }, SLEEPY: { tone: 'mute', mark: 'z' } };

function MateCard({ d }: { d: Dash }) {
  const { data: m } = useApi<Mate>('/me/mate');
  const study = `/clear-management/${d.enrollmentId}/study`;
  if (!m) return <Card className="min-h-[280px]"><h2 className="text-lg font-bold">공부 메이트</h2></Card>;
  if (!m.adopted || !m.pet) return (
    <Card className="flex flex-col">
      <h2 className="text-lg font-bold">공부 메이트</h2>
      <p className="mt-1 text-sm text-ink-soft">강아지 또는 고양이 한 마리와 함께 공부해요. 공부할수록 다섯 단계로 성장해요.</p>
      <div className="flex flex-1 items-center justify-center gap-3 py-3"><GxPetArt species="DOG" level={1} size={128} /><GxPetArt species="CAT" level={1} size={128} /></div>
      <div className="pt-2"><ButtonLink href="/my/mate" className="w-full">메이트 고르기</ButtonLink><p className="mt-2 text-center text-xs text-ink-mute">선택하지 않아도 챌린지 이용에는 영향이 없어요.</p></div>
    </Card>
  );
  const left = Math.max(0, d.recommendedDailyMin - d.record.todayMin), cond = COND[m.condition.key];
  return (
    <Card className="flex flex-col">
      <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-bold">공부 메이트</h2><Tag tone={cond.tone}><span aria-hidden>{cond.mark}</span> 컨디션 {m.condition.label}</Tag></div>
      <div className="mt-3 flex items-center gap-4">
        <span className="shrink-0 rounded-2xl bg-paper p-1"><GxPetArt species={m.pet.species} level={m.level} costume={m.pet.costume} condition={m.condition.key} size={128} /></span>
        <div className="min-w-0 flex-1">
          <div className="truncate font-bold">{m.pet.name}</div>
          <div className="num mt-0.5 text-sm font-bold text-cobalt">LV.{m.level} <span className="font-sans text-ink-soft">{m.stage.label}</span></div>
          <div className="mt-2"><Bar value={m.progress.pct} label={`${m.pet.name} 경험치`} tone={m.level === 5 ? 'clear' : 'cobalt'} /></div>
          <div className="mt-1 text-xs text-ink-soft"><span className="num font-bold text-ink">{m.xp.toLocaleString()} XP</span> {m.progress.to === null ? '· 최종 단계 달성' : m.progress.lockedByClear ? '· 합격 인증 승인 후 최종 진화' : `· 다음 단계까지 ${m.progress.toNext} XP`}</div>
          <div className="mt-2 rounded-xl bg-paper px-3 py-2 text-sm">“{m.condition.message}”</div>
        </div>
      </div>
      <div className="mt-auto pt-4">
        <ButtonLink href={study} variant="dark" className="w-full"><Play size={16} aria-hidden /> {left > 0 ? `오늘의 학습 ${left}분 더` : '오늘의 학습 이어가기'}</ButtonLink>
        <p className="mt-2 text-center text-[11px] text-ink-mute">여러 챌린지의 학습이 한 메이트에 모여요 · XP는 포인트(P)와 별개예요</p>
      </div>
    </Card>
  );
}
