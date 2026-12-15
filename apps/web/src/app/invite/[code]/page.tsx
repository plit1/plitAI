'use client';
/** 초대 링크 랜딩 — 데모 v3.0 RfInvitePage. 초대한 회원 닉네임은 서버에서 가린 값만, 금액은 서버 정책값 (시연 버튼 없음) */
import { MessageCircle } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { recruitState, rewardOf, usePlans, type Offering } from '@/lib/challenges';
import { useApi } from '@/lib/use-api';
import { RfPill } from '@/components/booster';
import { CertPhoto } from '@/components/cert-art';
import { ButtonLink, Empty, P, won } from '@/components/demo-ui';
import { Spinner } from '@/components/ui';

export default function Invite() {
  const { code } = useParams<{ code: string }>(); const { me } = useAuth();
  const [challengeId, setChallengeId] = useState<string | null>(null);
  useEffect(() => { setChallengeId(new URLSearchParams(window.location.search).get('challengeId')); }, []);
  const { data, loading } = useApi<{ valid: boolean; code?: string; inviter?: string; welcomePoints?: number }>(`/referral/${encodeURIComponent(code)}`);
  const off = useApi<Offering>(challengeId ? `/challenges/${encodeURIComponent(challengeId)}` : null);
  const plans = usePlans();
  const ref = useApi<{ referral?: { reward: number } }>('/policy/plans');
  if (loading || !data) return <Spinner />;
  if (!data.valid) return (
    <div className="rf-page">
      <Empty title="초대 링크를 확인할 수 없어요" desc="만료되었거나 주소가 잘못된 링크예요. 친구에게 링크를 다시 받아주세요. 링크가 없어도 PLIT 챌린지는 누구나 둘러볼 수 있어요."
        action={<div className="rf-row rf-center-row"><ButtonLink href="/finder">챌린지 둘러보기</ButtonLink><ButtonLink href="/referral" variant="outline">친구와 함께하기 알아보기</ButtonLink></div>} />
    </div>
  );
  const q = new URLSearchParams({ ref: data.code! }); if (challengeId) q.set('challengeId', challengeId);
  const o = off.data && off.data.status !== 'closed' ? off.data : null;
  const st = o ? recruitState(o) : null;
  const free = plans?.plans.find((p) => p.plan === 'FREE'), prem = plans?.plans.find((p) => p.plan === 'PREMIUM');
  const referralReward = ref.data?.referral?.reward;
  const own = !!me && me.referralCode === data.code;
  return (
    <div className="rf-page rf-narrow">
      {own && <p className="rf-warn" role="note"><b>내가 만든 초대 링크예요. </b>자기 자신이나 이미 가입한 회원에게는 추천 보상이 적용되지 않아요. 아래는 신규 친구에게 보이는 화면이에요.</p>}
      <section className="rf-invite">
        <p className="rf-eyebrow">PLIT 초대장</p>
        <h1 className="rf-hero-title">{data.inviter} 님이 PLIT 에 초대했어요</h1>
        <p className="rf-hero-desc">같은 자격증·같은 시험 회차 도전자들과 하나의 스터디룸에서 공부해요. 결제 없는 플릿런으로도 시작할 수 있어요.</p>
        {!me ? <ButtonLink href={`/signup?${q}`} size="lg" className="rf-mt12 w-full">가입하고 시작하기</ButtonLink>
          : !own && <p className="rf-fine rf-mt8">이미 가입한 회원은 추천 관계가 생기지 않아요.</p>}
        <p className="rf-fine rf-mt8">가입하면 가입 축하 {P(data.welcomePoints ?? 0)}를 드려요 · 초대 코드 {data.code}</p>
      </section>

      {o ? (
        <section className="rf-inv-card rounded-2xl bg-surface">
          <CertPhoto cert={{ id: o.certId, name: o.certName, field: o.field }} className="rf-inv-img" />
          <div className="rf-inv-body">
            <div className="rf-row">{st && <RfPill tone={st.tone}>{st.label}</RfPill>}<RfPill tone="mute">{o.round}</RfPill></div>
            <h2 className="rf-h2 rf-mt8">{o.certName} 챌린지</h2>
            <p className="rf-muted">{o.tagline}</p>
            <ul className="rf-mini">
              {free && <li>플릿런 {free.price ? won(free.price) : '무료'} · 합격 승인 {P(rewardOf(plans, 'FREE') ?? 0)}</li>}
              {prem && <li>플릿 부스터 패스 {won(prem.price)} · 합격 승인 {P(rewardOf(plans, 'PREMIUM') ?? 0)}</li>}
              <li>플릿런·플릿 부스터 패스 공용 회차 스터디룸 · 불합격 시 0P</li>
            </ul>
            <div className="rf-row rf-mt12">
              <ButtonLink href={`/challenges/${o.id}`}>챌린지 자세히 보기</ButtonLink>
              <ButtonLink href={`/study-room/${o.id}`} variant="outline"><MessageCircle size={16} aria-hidden />스터디룸 미리보기</ButtonLink>
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl bg-surface p-6">
          <p className="rf-muted">{challengeId ? '연결된 챌린지가 마감됐거나 찾을 수 없어 기본 안내를 보여드려요.' : 'PLIT의 자격증 챌린지를 둘러보고 마음에 드는 회차에 참여해 보세요.'}</p>
          <ButtonLink href="/finder" className="rf-mt12">챌린지 둘러보기</ButtonLink>
        </section>
      )}

      <section className="rf-mt16 rounded-2xl bg-surface p-6">
        <h2 className="rf-h2">초대 혜택 안내</h2>
        <p className="rf-muted">이 링크로 처음 가입한 친구가 첫 챌린지에 참여하고 첫 학습을 완료하면, 유효성 확인 후 초대한 회원에게 {referralReward ? P(referralReward) : '포인트'}가 적립돼요. 가입한 친구에게는 가입 축하 포인트가 적립돼요.</p>
        <p className="rf-fine">한 계정은 최초 귀속된 추천인 1명에게만 연결되며, 이후 다른 링크로 바꿀 수 없어요.</p>
      </section>
    </div>
  );
}
