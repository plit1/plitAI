'use client';
/** 나의 메이트 — 데모 v3.0 GxMatePanel. XP·단계·배지·진화 기록은 서버 원장 기준 (시연 버튼 없음) */
import { CheckCircle2, Circle, Lock, Pencil } from 'lucide-react';
import { useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { notifyMateChanged } from '@/lib/notify';
import { useApi } from '@/lib/use-api';
import { useRequireLogin } from '@/lib/use-login';
import { Button, Card, cx, dotDate, PageHead, Tag, type TagTone } from '@/components/demo-ui';
import { Modal } from '@/components/modal';
import { GxPetArt } from '@/components/pet-art';
import { ErrorBox, Spinner } from '@/components/ui';

type Species = 'DOG' | 'CAT';
interface Mate {
  adopted: boolean; pet: { species: Species; name: string; costume: string } | null;
  xp: number; level: number; stage: { label: string }; progress: { pct: number; toNext: number; to: number | null; lockedByClear: boolean }; clears: number;
  condition: { key: string; label: string; message: string }; badges: { id: string; label: string; done: boolean }[]; title: string;
  evolutions: { level: number; label: string; trigger: string; reachedAt: string }[]; cosmetics: { id: string; label: string; premium: boolean; available: boolean }[];
  premium: boolean; stages: { level: number; label: string; minXp: number }[]; note: string;
}
const KIND: Record<Species, string> = { DOG: '강아지', CAT: '고양이' };
const COND_TONE: Record<string, TagTone> = { GREAT: 'clear', GOOD: 'cobalt', TIRED: 'gold', SLEEPY: 'mute' };
const COND_EMOJI: Record<string, string> = { GREAT: '✨', GOOD: '🙂', TIRED: '😮‍💨', SLEEPY: '😴' };
const TRIGGER: Record<string, string> = { adopt: '만남', study: '학습', test: '실력 점검', streak: '7일 Streak', clear: '합격 승인', weekly: '주간 WIN', ai: 'AI 분석', mission: '미션' };

export default function MatePage() {
  const { ready } = useRequireLogin('/my/mate');
  const { data: m, error, loading, reload, setData } = useApi<Mate>(ready ? '/me/mate' : null);
  const [name, setName] = useState(''); const [err, setErr] = useState<string | null>(null);
  const [editing, setEditing] = useState(false); const [swap, setSwap] = useState(false); const [pick, setPick] = useState<Species>('DOG');
  const call = async (method: 'POST' | 'PATCH', json: object) => {
    setErr(null);
    try { setData(await api<Mate>('/me/mate', { method, json })); notifyMateChanged(); setName(''); setEditing(false); return true; } catch (e) { setErr(e instanceof ApiError ? e.message : '잠시 후 다시 시도해주세요.'); return false; }
  };
  if (!ready || loading) return <Spinner />;
  if (error) return <ErrorBox message={error.message} onRetry={reload} />;
  if (!m) return null;

  if (!m.adopted || !m.pet) return (
    <div className="mx-auto max-w-3xl">
      <PageHead title="나의 메이트" back={{ href: '/my', label: 'MY' }} />
      <Card className="flex flex-col items-center text-center">
        <p className="font-bold">함께 공부할 메이트를 골라주세요</p>
        <p className="mt-1 text-sm text-ink-soft">공부할수록 메이트가 자라요. 지금까지 쌓은 XP는 그대로 반영돼요.</p>
        <div className="mt-4 flex gap-3" role="radiogroup" aria-label="메이트 종류">
          {(['DOG', 'CAT'] as const).map((s) => (
            <button key={s} type="button" role="radio" aria-checked={pick === s} onClick={() => setPick(s)} className={cx('flex flex-col items-center rounded-2xl border-2 p-2 text-sm font-semibold', pick === s ? 'border-cobalt bg-cobalt-tint' : 'border-ink-line bg-paper')}>
              <GxPetArt species={s} level={1} size={92} still />{KIND[s]}
            </button>
          ))}
        </div>
        <div className="mt-4 w-full max-w-xs text-left">
          <label className="rf-label" htmlFor="mate-name-new">이름 (선택)</label>
          <input id="mate-name-new" className="rf-input" maxLength={12} value={name} onChange={(e) => setName(e.target.value)} placeholder="나의 메이트" />
        </div>
        {err && <p role="alert" className="mt-2 text-sm font-semibold text-risk">{err}</p>}
        <Button className="mt-4" onClick={() => call('POST', { species: pick, name: name || undefined })}>{KIND[pick]}와 함께하기</Button>
      </Card>
    </div>
  );

  const pet = m.pet, other: Species = pet.species === 'DOG' ? 'CAT' : 'DOG';
  const sel = m.cosmetics.find((c) => c.id === pet.costume);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHead title="나의 메이트" back={{ href: '/my', label: 'MY' }} />
      <Card className="p-6">
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
          <span className="shrink-0 rounded-3xl bg-paper p-2"><GxPetArt species={pet.species} level={m.level} costume={pet.costume} condition={m.condition.key} size={168} /></span>
          <div className="w-full min-w-0 flex-1">
            {editing ? (
              <div>
                <label htmlFor="gx-rename" className="mb-1 block text-sm font-semibold">메이트 이름</label>
                <div className="flex gap-2">
                  <input id="gx-rename" value={name} maxLength={12} onChange={(e) => { setName(e.target.value); setErr(null); }} aria-invalid={!!err} className="h-11 min-w-0 flex-1 rounded-xl border border-ink-line bg-paper px-3 text-[16px]" />
                  <Button size="sm" onClick={() => name.trim() && call('PATCH', { name })}>저장</Button>
                  <Button size="sm" variant="ghost" onClick={() => { setEditing(false); setErr(null); }}>취소</Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold">{pet.name}</h1>
                <button type="button" onClick={() => { setName(pet.name); setEditing(true); }} className="inline-flex min-h-[40px] items-center gap-1 rounded-lg px-2 text-sm font-semibold text-ink-soft hover:bg-ink/5"><Pencil size={14} aria-hidden /> 이름 변경</button>
              </div>
            )}
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
              <span className="num font-bold text-cobalt">LV.{m.level} {m.stage.label}</span><span className="text-ink-mute">·</span><span className="text-ink-soft">{KIND[pet.species]}</span>
              <Tag tone={COND_TONE[m.condition.key] ?? 'mute'}><span aria-hidden>{COND_EMOJI[m.condition.key]}</span> 컨디션 {m.condition.label}</Tag>
              <Tag tone="gold">{m.title}</Tag>
            </div>
            <p className="mt-1 text-sm text-ink-soft">{m.condition.message}</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-label="메이트 경험치" aria-valuenow={m.progress.pct} aria-valuemin={0} aria-valuemax={100}>
              <div className={cx('h-full rounded-full', m.level === 5 ? 'bg-clear' : 'bg-cobalt')} style={{ width: `${m.progress.pct}%` }} />
            </div>
            <div className="mt-1 text-xs text-ink-soft">
              <span className="num font-bold text-ink">{m.xp.toLocaleString('ko-KR')} XP</span>{' '}
              {m.progress.to === null ? '· 최종 단계' : m.progress.lockedByClear ? '· XP 충분 · 합격 인증 승인 후 최종 진화' : `· 다음 단계 ${m.progress.to.toLocaleString('ko-KR')} XP`}
            </div>
            <div className="mt-4 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => setSwap(true)}>종류 변경 · {KIND[other]}로</Button></div>
            {err && !swap && <p role="alert" className="mt-2 text-sm font-semibold text-risk">{err}</p>}
          </div>
        </div>
      </Card>

      <Card className="mt-3">
        <h3 className="font-bold">코스튬</h3>
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5" role="radiogroup" aria-label="코스튬 선택">
          {m.cosmetics.map((c) => {
            const locked = !c.available, on = pet.costume === c.id;
            return (
              <button key={c.id} type="button" role="radio" aria-checked={on} disabled={locked} aria-label={c.label} onClick={() => call('PATCH', { costume: c.id })}
                className={cx('relative flex flex-col items-center rounded-2xl border-2 p-2 text-xs font-semibold', on ? 'border-cobalt bg-cobalt-tint' : 'border-ink-line bg-paper', locked && 'opacity-60')}>
                <GxPetArt species={pet.species} level={m.level} costume={c.id} size={64} still />
                <span className="mt-1 text-center leading-tight">{c.label}</span>
                {c.premium && <span className="mt-1 inline-flex items-center gap-0.5 text-[10px] font-bold text-gold">{locked && <Lock size={10} aria-hidden />} 플릿 부스터 패스</span>}
              </button>
            );
          })}
        </div>
        {sel?.premium && !m.premium && <p className="mt-2 text-sm text-ink-soft">플릿 부스터 패스 코스튬은 잠겨 기본 모습으로 보여요. XP·진화 단계는 그대로 보존돼요.</p>}
      </Card>

      <Card className="mt-3">
        <h3 className="font-bold">성장 갤러리</h3>
        <ol className="mt-3 grid grid-cols-5 gap-1.5">
          {m.stages.map((s) => {
            const open = m.level >= s.level;
            return (
              <li key={s.level} className="flex flex-col items-center text-center">
                <span className={cx('rounded-2xl p-1', open ? 'bg-paper' : 'bg-ink/5')} style={open ? undefined : { filter: 'grayscale(1) brightness(0.35)', opacity: 0.35 }}>
                  <GxPetArt species={pet.species} level={s.level} size={60} still title={open ? undefined : `${s.label} 단계 · 아직 잠겨 있어요`} />
                </span>
                <span className={cx('num mt-1 text-[11px] font-bold', open ? 'text-ink' : 'text-ink-mute')}>LV.{s.level}</span>
                <span className="text-[10px] leading-tight text-ink-mute">{open ? s.label : s.level === 5 ? `${s.minXp.toLocaleString('ko-KR')}XP+합격` : `${s.minXp}XP`}</span>
              </li>
            );
          })}
        </ol>
      </Card>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Card>
          <h3 className="font-bold">진화 기록</h3>
          <ul className="mt-2 space-y-1.5 text-sm">
            {[...m.evolutions].reverse().map((e) => (
              <li key={e.level} className="flex items-center gap-2">
                <span className="num w-12 shrink-0 font-bold text-cobalt">LV.{e.level}</span>
                <span className="min-w-0 flex-1 truncate">{e.label} · {TRIGGER[e.trigger] ?? e.trigger}</span>
                <span className="shrink-0 text-xs text-ink-mute">{dotDate(e.reachedAt)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <h3 className="font-bold">보유 배지 {m.badges.filter((b) => b.done).length}/{m.badges.length}</h3>
          <ul className="mt-2 grid grid-cols-2 gap-1.5">
            {m.badges.map((b) => (
              <li key={b.id} data-done={b.done} className={cx('flex items-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold', b.done ? 'bg-clear-tint' : 'bg-paper text-ink-mute')}>
                {b.done ? <CheckCircle2 size={14} className="text-clear-deep" aria-hidden /> : <Circle size={14} aria-hidden />} {b.label}
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <p className="mt-3 text-xs text-ink-mute">{m.note}</p>

      <Modal open={swap} onClose={() => setSwap(false)} title={`${KIND[other]}로 바꿀까요?`}>
        <div className="flex justify-center"><GxPetArt species={other} level={m.level} costume={pet.costume} size={140} still /></div>
        <p className="mt-3 text-sm text-ink-soft">누적 XP {m.xp.toLocaleString('ko-KR')}, LV.{m.level} 단계, 배지, 진화 기록은 그대로 유지되고 종류만 바뀌어요.</p>
        {err && <p role="alert" className="mt-2 text-sm font-semibold text-risk">{err}</p>}
        <div className="mt-6 grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={() => setSwap(false)}>취소</Button>
          <Button onClick={async () => { if (await call('PATCH', { species: other })) setSwap(false); }}>바꾸기</Button>
        </div>
      </Modal>
    </div>
  );
}
