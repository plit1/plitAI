'use client';
/** 친구와 함께하기 — 데모 v3.0 RfReferralPage. 금액·한도는 서버 정책값, 이력은 실제 귀속 기록만 (데모 보기 시점 전환·시뮬레이터 없음) */
import { Check, Copy, Flag, Link2, Lock, MessageCircle, Share2, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { RfPill } from '@/components/booster';
import { Button, ButtonLink, cx, dotDate, Num } from '@/components/demo-ui';
import { ErrorBox, Spinner } from '@/components/ui';

interface Ref {
  code: string; eligible: boolean; link: string; policy: { reward: number; monthlyCount: number; monthlyPoints: number };
  month: { month: string; count: number; points: number }; stats: { invited: number; joined: number; pending: number; rewarded: number };
  friends: { alias: string; joinedAt: string; step: 'SIGNED_UP' | 'ENROLLED' | 'PENDING_APPROVAL' | 'REWARDED' | 'REJECTED'; amount: number | null }[]; rules: string[];
}
interface Enr { id: string; plan: string; status: string; offering: { id: string; certName: string; round: string } }
type Tone = 'mute' | 'cobalt' | 'gold' | 'clear' | 'risk';
const STAGE_LABELS = ['가입', '챌린지 참여', '첫 학습', '승인 대기', '보상 완료'];
const STAGE: Record<Ref['friends'][number]['step'], { i: number; label: string; tone: Tone }> = {
  SIGNED_UP: { i: 0, label: '가입', tone: 'mute' }, ENROLLED: { i: 1, label: '챌린지 참여', tone: 'cobalt' },
  PENDING_APPROVAL: { i: 3, label: '승인 대기', tone: 'gold' }, REWARDED: { i: 4, label: '보상 완료', tone: 'clear' }, REJECTED: { i: -1, label: '보상 대상 아님', tone: 'risk' },
};
const won = (n: number) => n.toLocaleString('ko-KR');

export default function Referral() {
  const { me, ready } = useAuth();
  const plans = useApi<{ referral: { reward: number; monthlyCount: number; monthlyPoints: number } }>('/policy/plans');
  const ref = useApi<Ref>(me ? '/me/referral' : null);
  const enrs = useApi<Enr[]>(me ? '/me/enrollments' : null);
  const active = useMemo(() => (enrs.data ?? []).filter((e) => e.status !== 'CANCELLED'), [enrs.data]);
  const [offId, setOffId] = useState(''); const [copied, setCopied] = useState(false); const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (!copied) return; const t = setTimeout(() => setCopied(false), 2200); return () => clearTimeout(t); }, [copied]);

  const pol = ref.data?.policy ?? plans.data?.referral;
  if (!ready || !pol || (me && (ref.loading || enrs.loading))) return plans.error ? <ErrorBox message={plans.error.message} onRetry={plans.reload} /> : <Spinner />;
  if (ref.error) return <ErrorBox message={ref.error.message} onRetry={ref.reload} />;
  const r = ref.data;
  const linkOff = offId || active[0]?.offering.id || '';
  const link = r ? `${r.link}${linkOff ? `?challengeId=${encodeURIComponent(linkOff)}` : ''}` : '';
  const canShare = typeof navigator !== 'undefined' && !!navigator.share;
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setErr(null); } catch { setErr('복사하지 못했어요. 링크를 길게 눌러 직접 복사해주세요.'); } };
  const share = async () => { try { await navigator.share({ title: 'PLIT 챌린지 함께해요', text: 'PLIT에서 같은 자격증 챌린지에 함께 도전해요!', url: link }); } catch { /* 공유 취소 */ } };
  const usage = r ? r.month : null;
  const full = !!usage && (usage.count >= pol.monthlyCount || usage.points >= pol.monthlyPoints);
  const steps: [string, string][] = [
    ['초대 링크 공유', '챌린지 참여 중이면 플릿런·플릿 부스터 패스 누구나 링크를 만들 수 있어요.'],
    ['친구 신규 가입', '내 링크로 처음 가입해야 해요. 기존 회원은 보상 대상이 아니에요.'],
    ['첫 챌린지 + 첫 학습', '친구가 첫 챌린지에 참여하고 1분 이상 유효 학습을 완료해요.'],
    [`확인 후 ${won(pol.reward)}P`, `유효성 확인을 거쳐 나에게 ${won(pol.reward)}P를 적립해요.`],
  ];
  const policyRows: [string, string][] = [
    ['초대 자격', '유효한 챌린지 참여 기록이 있는 회원 (플릿런/플릿 부스터 패스 동일)'],
    ['초대 대상', '신규 가입자. 기존 가입자는 소개 링크 열람만 가능, 보상 없음'],
    ['보상 조건', '추천코드로 귀속된 신규 친구의 첫 유효 챌린지 참여 + 첫 유효 학습 완료'],
    ['첫 학습 검증', '학습 세션 규칙 그대로 · 1분 미만·단순 접속·허위 입력 불인정'],
    ['지급', `추천인 ${won(pol.reward)}P · 운영 확인 후 적립`],
    ['지급 횟수', '친구 계정 기준 평생 1회 · 최초 귀속 추천인에게만'],
    ['월 한도', `추천인당 월 ${pol.monthlyCount}건 / ${won(pol.monthlyPoints)}P (한국 시간 기준 달력 월)`],
    ['부정 행위', '중복 계정·자기 추천·허위 학습·참여 취소는 보상 대상이 아니며 사유를 기록'],
  ];

  return (
    <div className="rf-page">
      <section className="rf-hero">
        <div className="rf-hero-main">
          <p className="rf-eyebrow">친구와 함께하기</p>
          <h1 className="rf-hero-title">친구와 함께 도전하고,<br /><span className="rf-gold">{won(pol.reward)}P</span> 받아요!</h1>
          <p className="rf-hero-desc">내 링크로 처음 가입한 친구가 첫 챌린지에 참여하고 첫 학습을 완료하면, 유효성 확인 후 나에게 {won(pol.reward)}P를 드려요.</p>
          <p className="rf-hero-note"><ShieldCheck size={16} aria-hidden />플릿런·플릿 부스터 패스 구분 없이 챌린지 참여 중인 회원만 초대 링크를 발급할 수 있습니다.</p>
        </div>
        <div className="rf-hero-coin" aria-hidden="true"><span>+{won(pol.reward)}</span><small>P</small></div>
      </section>

      {!me ? (
        <section className="rf-gate rounded-2xl bg-surface p-6">
          <span className="rf-gate-ic"><Lock size={20} aria-hidden /></span>
          <h2 className="rf-h2">로그인한 챌린지 참여 회원만 링크를 만들 수 있어요</h2>
          <p className="rf-muted">초대 조건과 보상 방식은 누구나 확인할 수 있어요. 챌린지에 참여하면 바로 초대 링크를 발급받을 수 있어요.</p>
          <div className="rf-row"><ButtonLink href="/login?next=/referral">로그인</ButtonLink><ButtonLink href="/finder" variant="outline">챌린지 찾기</ButtonLink></div>
        </section>
      ) : !r?.eligible ? (
        <section className="rf-gate rounded-2xl bg-surface p-6">
          <span className="rf-gate-ic"><Flag size={20} aria-hidden /></span>
          <h2 className="rf-h2">챌린지에 참여하면 초대 링크를 만들 수 있어요</h2>
          <p className="rf-muted">무료 플릿런으로 참여해도 초대 자격이 생겨요. 참여 중인 챌린지 상세와 스터디룸을 초대 링크에 연결할 수 있어요.</p>
          <div className="rf-row"><ButtonLink href="/finder">챌린지 참여하기</ButtonLink></div>
        </section>
      ) : (
        <section className="rf-issue rounded-2xl bg-surface p-6">
          <div className="rf-sec-head"><h2 className="rf-h2">내 초대 링크</h2><RfPill tone="cobalt">추천코드 {r.code}</RfPill></div>
          {active.length > 0 && (
            <>
              <label className="rf-label" htmlFor="rf-off">링크에 연결할 내 챌린지</label>
              <select id="rf-off" className="rf-input" value={linkOff} onChange={(e) => setOffId(e.target.value)}>
                {active.map((e) => <option key={e.id} value={e.offering.id}>{e.offering.certName} · {e.offering.round} ({e.plan === 'PREMIUM' ? '플릿 부스터 패스' : '플릿런'})</option>)}
              </select>
              <p className="rf-fine">친구가 링크를 열면 이 챌린지 정보와 공용 스터디룸 안내를 먼저 보게 돼요.</p>
            </>
          )}
          {full && <p className="rf-warn" role="note">이번 달 보상 한도({pol.monthlyCount}건·{won(pol.monthlyPoints)}P)에 도달했어요. 링크는 계속 쓸 수 있지만 이번 달에는 추가 보상이 지급되지 않아요.</p>}
          <div className="rf-linkbox">
            <code className="rf-link" aria-label="초대 링크">{link}</code>
            <div className="rf-row">
              <Button onClick={copy} aria-live="polite">{copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}{copied ? '복사했어요!' : '링크 복사'}</Button>
              {canShare && <Button variant="outline" onClick={share}><Share2 size={16} aria-hidden />공유하기</Button>}
              <ButtonLink variant="ghost" href={`/invite/${r.code}${linkOff ? `?challengeId=${encodeURIComponent(linkOff)}` : ''}`}><Link2 size={16} aria-hidden />친구 화면 미리보기</ButtonLink>
            </div>
          </div>
          {err && <p className="rf-msg is-err" role="alert">{err}</p>}
        </section>
      )}

      <div className="rf-grid2">
        <section className="rounded-2xl bg-surface p-6">
          <div className="rf-sec-head"><h2 className="rf-h2">이번 달 초대 보상</h2><span className="rf-fine">{usage ? usage.month : ''} · 한국 시간</span></div>
          <p className="rf-big"><Num value={won(usage?.points ?? 0)} unit="P" className="rf-num-big" /></p>
          <div className="h-2 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-label="월 보상 건수 사용률" aria-valuemin={0} aria-valuemax={pol.monthlyCount} aria-valuenow={usage?.count ?? 0}>
            <div className="h-full rounded-full bg-cobalt" style={{ width: `${Math.min(100, ((usage?.count ?? 0) / Math.max(1, pol.monthlyCount)) * 100)}%` }} />
          </div>
          <p className="rf-muted rf-mt8">보상 {usage?.count ?? 0}/{pol.monthlyCount}건 · 잔여 {Math.max(0, pol.monthlyCount - (usage?.count ?? 0))}건 · {won(Math.max(0, pol.monthlyPoints - (usage?.points ?? 0)))}P</p>
        </section>
        <section className="rounded-2xl bg-surface p-6">
          <h2 className="rf-h2">이렇게 받아요</h2>
          <ol className="rf-steps">{steps.map(([t, d], i) => <li key={t}><span className="rf-step-n">{i + 1}</span><div><b>{t}</b><p className="rf-muted">{d}</p></div></li>)}</ol>
        </section>
      </div>

      {me && (
        <section className="rf-mt16 rounded-2xl bg-surface p-6">
          <div className="rf-sec-head"><h2 className="rf-h2">초대 이력</h2><span className="rf-fine">친구 정보는 익명 식별자로만 표시해요</span></div>
          {!r || r.friends.length === 0 ? <p className="rf-empty">{r?.eligible ? '아직 초대한 친구가 없어요. 링크를 공유해 보세요.' : '초대 링크를 만들면 여기에서 진행 상황을 볼 수 있어요.'}</p> : (
            <ul className="rf-hist">
              {r.friends.map((f) => {
                const s = STAGE[f.step];
                return (
                  <li key={f.alias + f.joinedAt} className="rf-hist-item">
                    <div className="rf-hist-top">
                      <span className="rf-avatar" aria-hidden="true">{f.alias.slice(-1)}</span>
                      <div className="rf-grow"><div className="rf-hist-name">{f.alias}</div><div className="rf-fine">{dotDate(f.joinedAt)} 가입</div></div>
                      <div className="rf-hist-right"><RfPill tone={s.tone}>{s.label}</RfPill><b className={cx('num', f.step === 'REWARDED' ? 'rf-plus' : 'rf-zero')}>{f.step === 'REWARDED' && f.amount ? `+${won(f.amount)}P` : '0P'}</b></div>
                    </div>
                    {s.i >= 0 && <ol className="rf-track" aria-label="진행 단계">{STAGE_LABELS.map((l, i) => <li key={l} className={cx(i <= s.i && 'is-done')}>{l}</li>)}</ol>}
                  </li>
                );
              })}
            </ul>
          )}
          {active.length > 0 && <p className="rf-fine rf-mt8"><MessageCircle size={14} className="mr-1 inline" aria-hidden />같은 회차에 참여한 친구와는 회차 공용 스터디룸에서 함께할 수 있어요. 친구 학습 활동은 자동 공개되지 않아요.</p>}
        </section>
      )}

      <details className="rf-policy">
        <summary>추천 보상 정책 자세히 보기</summary>
        <div className="rf-table-wrap"><table className="rf-table"><tbody>{policyRows.map(([a, b]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td></tr>)}</tbody></table></div>
        <ul className="rf-fine space-y-1">{(r?.rules ?? []).map((x) => <li key={x}>· {x}</li>)}</ul>
        <p className="rf-fine">보상은 포인트 원장에 1건으로 기록되고, 잔액을 직접 수정하지 않아요. 합격 보상·이용권 결제와는 별도로 관리돼요.</p>
      </details>
    </div>
  );
}
