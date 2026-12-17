'use client';
/**
 * 플릿 부스터 패스 상품 화면 — 데모 v3.0 BpPassPage 구성.
 * 결제는 데모의 모의 PG 대신 기존 서버 결제 흐름(/checkout → 서버 승인 → 이용권 발급)으로 연결한다.
 * 금액·환불 기간은 서버 정책값만 표시하고, 중복 구매·취소 회차는 서버가 막는다.
 */
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { Spinner } from '@/components/ui';
import { Button, ButtonLink, Card, cx, dotDate, Empty, PageHead, won } from '@/components/demo-ui';
import { CertIcon } from '@/components/cert-art';
import { BP_AI_FEATURES, BP_SRC, BpCompareTable, BpPill, Plans } from '@/components/booster';

interface Detail { id: string; certId: string; certName: string; field: string; round: string; status: string; examDate: string; policy: { passPrice: number } }
interface Pass { id: string; offeringId: string; status: string; source: string; startAt: string; expiresAt: string }
interface Enr { id: string; status: string; offering: { id: string } }
const GRACE_DAYS = 30; // 서버 PASS_GRACE_DAYS: 시험일 + 30일까지 이용

function PassPage() {
  const { offeringId: id } = useParams<{ offeringId: string }>();
  const sp = useSearchParams(); const router = useRouter();
  const { me, ready } = useAuth();
  const d = useApi<Detail>(`/challenges/${id}`);
  const plans = useApi<Plans>('/policy/plans');
  const passes = useApi<Pass[]>(me ? '/payments/me/passes' : null);
  const enrs = useApi<Enr[]>(me ? '/me/enrollments' : null);
  const [agree, setAgree] = useState(false); const [err, setErr] = useState('');
  if (d.loading || !ready) return <Spinner />;
  if (d.error || !d.data) return <Empty title="시험 회차를 찾을 수 없어요" action={<ButtonLink href="/ai">AI 부스터로</ButtonLink>} />;
  const o = d.data, price = o.policy.passPrice, refundDays = plans.data?.refundDays ?? 7;
  const pass = passes.data?.find((p) => p.offeringId === o.id && p.status === 'ACTIVE' && Date.parse(p.expiresAt) > Date.now());
  const enr = enrs.data?.find((e) => e.offering.id === o.id && e.status !== 'CANCELLED');
  const endAt = new Date(new Date(o.examDate).getTime() + GRACE_DAYS * 86400000).toISOString();
  const cancelled = o.status === 'cancelled';
  const pay = () => {
    setErr('');
    if (!agree) return setErr('상품 안내와 환불 정책에 동의해주세요.');
    router.push(`/checkout/${encodeURIComponent(o.id)}?next=pass`);
  };
  return (
    <div className="mx-auto max-w-2xl">
      <PageHead title="플릿 부스터 패스" desc="PLIT BOOSTER PASS · 시험 회차별 1회 구매 · 월 자동결제 없음" back={{ href: `/ai?session=${o.id}`, label: 'AI 부스터' }} />
      <section className="bp-hero">
        <div className="bp-hero-code">PLIT BOOSTER PASS</div>
        <div className="bp-hero-name">플릿 부스터 패스</div>
        <div className="bp-hero-price">{won(price)}<span> / 시험 회차당 1회 · 부가세 포함</span></div>
        <div className="bp-chips">{['월 구독 아님', '자동결제 없음', '챌린지 가입 전에도 AI 분석 사용', '챌린지 참여권 포함'].map((x) => <span key={x}>{x}</span>)}</div>
      </section>
      <Card className="bp-mt16">
        <b className="bp-card-title">적용 회차</b>
        <div className="bp-row-card bp-mt8">
          <CertIcon cert={{ id: o.certId, name: o.certName, field: o.field }} />
          <div className="rf-grow"><b>{o.certName}</b><div className="rf-fine">{`${o.round} · 시험일 ${dotDate(o.examDate)}`}</div></div>
        </div>
        <dl className="bp-dl">
          <dt>자격증 ID · 회차 ID</dt><dd><code>{`${o.certId} · ${o.id}`}</code></dd>
          <dt>이용 기간</dt><dd>{`결제 완료 시점 ~ ${dotDate(endAt)}`}</dd>
          <dt>종료일 기준</dt><dd>{`시험일 ${dotDate(o.examDate)} + ${GRACE_DAYS}일 (합격 인증 기간 포함)`}</dd>
          {cancelled && <><dt>회차 상태</dt><dd className="bp-err-t">시험 취소 · 구매 불가</dd></>}
        </dl>
      </Card>
      <Card className="bp-mt16">
        <b className="bp-card-title">포함된 AI 기능</b>
        <ul className="bp-feat bp-mt8">{BP_AI_FEATURES.map(([a, b]) => <li key={a}>{a}<span className={cx('bp-tag', b === '부스터' && 'is-dark')}>{b}</span></li>)}</ul>
        <p className="rf-fine rf-mt8">AI 결과는 PLIT에 기록된 학습시간·진도·간단 테스트로 계산한 추정 지표예요. 실제 검증된 합격 확률이 아니며, 비교는 같은 회차·같은 챌린지 내부 기록만 쓰고 표본이 10명 미만이면 표시하지 않아요. 외부 AI 서비스로 개인정보를 보내지 않아요.</p>
      </Card>
      <Card className="bp-mt16"><b className="bp-card-title">플릿런 vs 플릿 부스터 패스</b><div className="bp-mt8"><BpCompareTable plans={plans.data} /></div></Card>
      <Card className="bp-mt16">
        <b className="bp-card-title">환불 · 변경 안내</b>
        <ul className="bp-feat bp-mt8">
          <li>{`결제 후 ${refundDays}일 이내 직접 환불 (MY › 플릿 부스터 패스)`}</li>
          <li>환불하면 이용권이 회수되고, 이 이용권으로 참여 중인 챌린지는 플릿런으로 전환돼요</li>
          <li>시험 연기 시 이용 기간이 연장되고, 시험 취소 시 이용권 취소·전액 환불돼요</li>
          <li>{`결제 후 ${refundDays}일이 지나면 고객센터로 문의해주세요`}</li>
          <li>같은 회차의 유효한 이용권은 중복 구매되지 않아요</li>
        </ul>
      </Card>
      {pass ? (
        <section className="bp-card bp-ok bp-mt16">
          <div className="rf-row rf-between"><b className="bp-card-title">이 회차 이용권을 보유 중이에요</b><BpPill st="ACTIVE" /></div>
          <p className="rf-muted rf-mt8">{`${BP_SRC[pass.source] ?? ''} · ${dotDate(pass.startAt)} ~ ${dotDate(pass.expiresAt)} · 추가 결제 없이 이용해요.`}</p>
          {sp.get('paid') === '1' && <p role="status" className="rf-msg is-ok">결제 승인 → 서버 확인 → 이용권 발급 완료</p>}
          <div className="rf-row rf-mt12">
            {!enr && o.status === 'open' && <ButtonLink href={`/challenges/${o.id}/join?plan=PREMIUM`}>플릿 부스터 패스로 참여하기</ButtonLink>}
            <ButtonLink href={`/ai?session=${o.id}`} variant="outline">AI 상세 분석</ButtonLink>
            <ButtonLink href="/my/passes" variant="ghost">MY › 이용권</ButtonLink>
          </div>
        </section>
      ) : (
        <section className="bp-card bp-mt16" aria-label="결제">
          <b className="bp-card-title">결제</b>
          <div className="bp-sum">
            <div><span>플릿 부스터 패스 · {o.round}</span><b>{won(price)} (VAT 포함)</b></div>
            <div><span>자동결제</span><b>없음 (1회 결제)</b></div>
            <div className="is-total"><span>결제 금액</span><b>{won(price)}</b></div>
          </div>
          <label className="bp-check">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>상품 안내(적용 회차·종료일·가격)와 환불 정책을 확인했어요.</span>
          </label>
          {err && <p role="alert" className="bp-err">{err}</p>}
          <Button size="lg" className="bp-w-full bp-mt12" disabled={cancelled} onClick={pay}>{`${won(price)} 결제하기`}</Button>
          <p className="rf-fine rf-mt8">결제 화면에서 결제 수단을 고르면 서버가 금액을 다시 확인한 뒤 이용권을 발급해요.{!me && ' 결제하려면 로그인이 필요해요.'}</p>
        </section>
      )}
    </div>
  );
}
export default function Page() { return <Suspense fallback={<Spinner />}><PassPage /></Suspense>; }
