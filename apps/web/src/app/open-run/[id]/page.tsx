'use client';
/** 오픈런 요청 상세 — 데모 v3.0 OrRequestDetailPage */
import { useParams } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { ButtonLink, cx, Empty, PageHead } from '@/components/demo-ui';
import { OR_ST, OrRequestCard, type OrReq } from '@/components/open-run';
import { Spinner } from '@/components/ui';

const ORDER = ['PENDING_REVIEW', 'COLLECTING', 'THRESHOLD_REACHED', 'UNDER_REVIEW', 'OPENED'];

export default function OpenRunDetail() {
  const { id } = useParams<{ id: string }>(); const { me, ready } = useAuth();
  const r = useApi<OrReq>(ready ? `/open-run/${id}` : null);
  if (!ready || r.loading) return <Spinner />;
  if (r.error || !r.data) return <div className="rf-page"><Empty title="요청을 찾을 수 없어요" desc="검토 중이거나 종료된 요청이에요." action={<ButtonLink href="/open-run">챌린지 오픈런으로</ButtonLink>} /></div>;
  const req = r.data, idx = ORDER.indexOf(req.status);
  return (
    <div className="rf-page rf-narrow">
      <PageHead title="" back={{ href: '/open-run', label: '챌린지 오픈런' }} />
      <OrRequestCard req={req} mine={!!req.interested} big loggedIn={!!me} onChanged={r.reload} />
      <section className="rf-mt16 rounded-2xl bg-surface p-6">
        <h2 className="rf-h2">진행 상태</h2>
        <ol className="rf-vtrack">{ORDER.map((s, i) => <li key={s} className={cx(idx >= 0 && i <= idx && 'is-done', i === idx && 'is-cur')}>{OR_ST[s].label}</li>)}</ol>
        {req.status === 'REJECTED' && <p className="rf-reason">반려 사유: {req.reviewNote || '운영 검토 결과'}</p>}
        <p className="rf-fine rf-mt8">목표 인원 달성은 자동 개설이 아니라 운영자 개설 심사 시작 조건이에요. 시험 일정·운영 수용력·리워드 예산·법적 적합성을 검토해 승인되면 정식 챌린지로 열려요.</p>
      </section>
    </div>
  );
}
