'use client';
/**
 * 참여하기 — 데모 v3.0 BpJoinPage·PlRoomPlanPanel·PlJoinDone·PlEnrolledActions 와 같은 구성.
 * 플릿런: 바로 참여(서버 정원·중복 검사) → 참여 완료 화면.
 * 플릿 부스터 패스: 이 회차 이용권이 있으면 바로 참여, 없으면 결제 화면(/checkout)으로 — 결제 승인 후 서버가 참여까지 처리한다.
 */
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { useAuth } from '@/lib/auth';
import { type Offering, recruitState, seats, useMemberState } from '@/lib/challenges';
import { CertIcon } from '@/components/cert-art';
import { LineIcon } from '@/components/shell';
import { Button, ButtonLink, Card, Empty, P, PageHead, PlanTag, Tag, cx, dotDate, won } from '@/components/demo-ui';
import { ErrorBox, Spinner } from '@/components/ui';

interface Detail extends Offering { cert: { id: string; name: string; field: string }; policy: { passPrice: number; rewards: { FREE: number; PREMIUM: number } } }
interface Pass { id: string; offeringId: string; status: string; expiresAt: string }
type PlanId = 'FREE' | 'PREMIUM';

const IC_CHAT = 'M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.6A8 8 0 1 1 21 12z';
const IC_USERS = 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8';
const ROOM_FEATURES: [string, string][] = [
  ['M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.6A8 8 0 1 1 21 12z', '실시간 응원 채팅'],
  ['M4 4h16v16H4zM8 9h8M8 13h8M8 17h5', '질문·정보 게시판'],
  ['M12 2l3 6.5 7 .9-5 4.8 1.3 7L12 17.8 5.7 21.2 7 14.2 2 9.4l7-.9z', '공부 달성 공유'],
];
const FEATURES: Record<PlanId, string[]> = {
  FREE: ['결제 없이 무료 참여', 'AI 로드맵 기본', '학습시간·진도 기본 기록', '기본 PLIT 도전 지표(추정) · 비교', '회차 스터디룸', '커뮤니티', '합격 인증'],
  PREMIUM: ['플릿런 전체 기능', '시험 회차당 1회 구매 (부가세 포함)', '목표별 확장 AI 로드맵', 'PLIT 도전 지표(추정)·학습량 추세·경쟁 순위', 'QUICK TEST 실력 점검 · 취약과목 분석', 'AI 학습전략 · CLEAR MODE', '캐릭터 추가 미션·성장 연출'],
};
const LABEL: Record<PlanId, string> = { FREE: '플릿런', PREMIUM: '플릿 부스터 패스' };

function RoomPanel({ d }: { d: Detail }) {
  return (
    <section className="mb-6 rounded-2xl border border-ink-line bg-surface p-5" aria-labelledby="pl-room-panel-title">
      <div className="flex items-center gap-2"><LineIcon d={IC_CHAT} className="shrink-0 text-cobalt" /><h2 id="pl-room-panel-title" className="text-lg font-bold">혼자 하는 공부가 아닌, 함께하는 챌린지</h2></div>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">챌린지에 참여하면 같은 자격증·같은 시험 회차 도전자들과 공용 스터디룸에서 만나요. <span className="text-ink-mute">({d.certName} {d.round} 전용 방)</span></p>
      <ul className="mt-3 flex flex-wrap gap-2" aria-label="스터디룸 기능">
        {ROOM_FEATURES.map(([ic, label]) => <li key={label} className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1 text-sm font-semibold"><LineIcon d={ic} size={16} className="shrink-0 text-cobalt" />{label}</li>)}
      </ul>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-clear-tint px-3 py-1 text-sm font-bold text-clear-deep"><LineIcon d="M20 6 9 17l-5-5" size={16} className="shrink-0" />플릿런 · 플릿 부스터 패스 모두 스터디룸 100% 이용 가능</span>
        <ButtonLink href={`/study-room/${d.id}`} size="sm" variant="outline"><LineIcon d={IC_CHAT} size={16} />이 회차 스터디룸 미리보기</ButtonLink>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-ink-mute">참여 완료 후 채팅·글쓰기가 가능해요.</p>
    </section>
  );
}

function Done({ d, enrollmentId, plan }: { d: Detail; enrollmentId: string; plan: PlanId }) {
  useEffect(() => { window.scrollTo({ top: 0 }); }, []);
  return (
    <div className="mx-auto max-w-2xl">
      <PageHead title="챌린지 참여 완료" desc={`${d.certName} ${d.round} · ${LABEL[plan]} 챌린지를 시작해요.`} />
      <Card className="p-6">
        <div className="flex flex-wrap items-center gap-2"><Tag tone="clear">참여 완료</Tag><PlanTag plan={plan} /><span className="text-xs text-ink-mute">합격 인증·승인 시 {P(d.policy.rewards[plan])} 지급 · 불합격 시 0P</span></div>
        <div className="mt-5 flex items-start gap-3 rounded-2xl bg-cobalt-tint p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cobalt text-white" aria-hidden><LineIcon d={IC_USERS} size={18} /></span>
          <div className="min-w-0"><p className="font-bold">이제 같은 회차 도전자들과 함께 공부해요</p><p className="mt-1 text-sm leading-relaxed text-ink-soft">{d.certName} {d.round} 스터디룸은 플릿런·플릿 부스터 패스 참여자가 함께 쓰는 하나의 방이에요. 채팅·질문 게시판·공부 인증을 바로 이용할 수 있어요.</p></div>
        </div>
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          <ButtonLink href={`/study-room/${d.id}`} size="lg"><LineIcon d={IC_CHAT} size={18} />도전자들과 인사하기</ButtonLink>
          <ButtonLink href={`/dashboard/${enrollmentId}`} size="lg" variant="outline">챌린지 대시보드로</ButtonLink>
        </div>
      </Card>
    </div>
  );
}

function Join() {
  const { id } = useParams<{ id: string }>();
  const sp = useSearchParams();
  const router = useRouter();
  const { me, ready } = useAuth();
  const { data: d, error, loading, reload } = useApi<Detail>(`/challenges/${id}`);
  const member = useMemberState();
  const [pass, setPass] = useState<Pass | null>(null);
  const [plan, setPlan] = useState<PlanId>(sp.get('plan') === 'PREMIUM' ? 'PREMIUM' : 'FREE');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ enrollmentId: string; plan: PlanId } | null>(null);
  useEffect(() => { if (ready && !me) router.replace(`/login?next=${encodeURIComponent(`/challenges/${id}/join${plan === 'PREMIUM' ? '?plan=PREMIUM' : ''}`)}`); }, [ready, me, router, id, plan]);
  useEffect(() => { if (me) api<Pass[]>('/me/passes').then((ps) => setPass(ps.find((p) => p.offeringId === id && p.status === 'ACTIVE' && new Date(p.expiresAt) > new Date()) ?? null)).catch(() => undefined); }, [me, id]);
  const enr = useMemo(() => member.enrollments.find((e) => e.offering.id === id && e.status !== 'CANCELLED'), [member.enrollments, id]);

  if (loading || !ready || !me) return <Spinner />;
  if (error?.status === 404) return <Empty title="챌린지를 찾을 수 없어요" action={<ButtonLink href="/">챌린지 둘러보기</ButtonLink>} />;
  if (error || !d) return <ErrorBox message={error?.message ?? '불러오지 못했어요.'} onRetry={reload} />;
  if (done) return <Done d={d} enrollmentId={done.enrollmentId} plan={done.plan} />;
  if (enr) return (
    <Empty title="이미 참여 중인 챌린지예요" desc="한 회차에는 한 번만 참여할 수 있어요." action={
      <div className="flex flex-wrap justify-center gap-2"><ButtonLink href={`/dashboard/${enr.id}`}>대시보드 보기</ButtonLink><ButtonLink href={`/study-room/${d.id}`} variant="outline"><LineIcon d={IC_CHAT} size={16} />스터디룸 입장</ButtonLink></div>} />
  );
  const s = seats(d), l = recruitState(d);
  if (l.closed) return <Empty title={`${l.label}된 챌린지예요`} desc="다른 챌린지를 둘러보세요." action={<ButtonLink href="/">챌린지 둘러보기</ButtonLink>} />;
  const left = (p: PlanId) => (p === 'FREE' ? s.freeLeft : s.premiumLeft);
  const cap = (p: PlanId) => (p === 'FREE' ? d.free.cap : d.premium.cap);

  const go = async () => {
    setErr('');
    if (left(plan) === 0) return setErr(`${LABEL[plan]} 정원이 마감됐어요. 다른 유형을 선택해주세요.`);
    if (plan === 'PREMIUM' && !pass) return router.push(`/checkout/${d.id}`);
    setBusy(true);
    try {
      const r = await api<{ enrollment: { id: string } }>(`/challenges/${d.id}/join`, { method: 'POST', json: { plan } });
      setDone({ enrollmentId: r.enrollment.id, plan });
    } catch (e) {
      if (e instanceof ApiError && e.code === 'PASS_REQUIRED') return router.push(`/checkout/${d.id}`);
      setErr(e instanceof ApiError ? e.message : '참여하지 못했어요. 잠시 후 다시 시도해주세요.');
    } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHead title="참여 유형을 선택해주세요" desc="플릿런은 0원 무료, 플릿 부스터 패스는 이 시험 회차 이용권을 1회 구매해 참여해요." back={{ href: `/challenges/${d.id}`, label: '챌린지 상세' }} />
      <div className="bp-row-card">
        <CertIcon cert={{ id: d.certId, name: d.certName, field: d.field }} />
        <div className="rf-grow"><b>{d.certName}</b><div className="rf-fine">{d.round} · {d.durationDays}일 · 모집 마감 {dotDate(d.recruitEnd)}</div></div>
      </div>
      <RoomPanel d={d} />
      <div role="radiogroup" aria-label="참여 유형 선택" className="bp-plan-grid">
        {(['FREE', 'PREMIUM'] as const).map((p) => {
          const full = left(p) === 0, on = plan === p;
          return (
            <button key={p} type="button" role="radio" aria-checked={on} disabled={full} onClick={() => { setPlan(p); setErr(''); }} className={cx('bp-plan', on && 'is-on')}>
              <div className="rf-row rf-between"><PlanTag plan={p} /><span className={cx('bp-radio', on && 'is-on')} aria-hidden /></div>
              <div className="bp-plan-price">{p === 'FREE' ? won(0) : pass ? '이용권 보유' : won(d.policy.passPrice)}</div>
              <div className="bp-plan-sub">{p === 'FREE' ? '결제 없이 즉시 참가' : pass ? `${dotDate(pass.expiresAt)}까지 · 추가 결제 없음` : '시험 회차당 1회 구매 · 부가세 포함'}</div>
              <div className="bp-plan-reward">합격 승인 시 {P(d.policy.rewards[p])}</div>
              <ul className="bp-feat">{FEATURES[p].map((f) => <li key={f}>{f}</li>)}</ul>
              <div className="rf-fine rf-mt8">{full ? '정원 마감' : `남은 자리 ${left(p)} / ${cap(p)}`} · 불합격 시 0P</div>
            </button>
          );
        })}
      </div>
      {err && <p role="alert" className="bp-err">{err}</p>}
      <Button size="lg" className="bp-w-full bp-mt16" disabled={busy} onClick={go}>
        {plan === 'FREE' ? '0원으로 플릿런 참여하기' : pass ? '추가 결제 없이 플릿 부스터 패스로 참여하기' : `플릿 부스터 패스 구매하고 참여하기 · ${won(d.policy.passPrice)}`}
      </Button>
      <p className="rf-fine rf-center">AI 분석은 챌린지 참여 전에도 이용할 수 있어요. <Link href={`/ai?session=${d.id}`} prefetch={false} className="bp-link">AI 분석 해보기 ›</Link></p>
    </div>
  );
}

export default function JoinPage() {
  return <Suspense fallback={<Spinner />}><Join /></Suspense>;
}
