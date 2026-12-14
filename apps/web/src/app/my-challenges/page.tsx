'use client';
/** 내 챌린지 — 데모 v3.0 Cce + ExListRow(시험정보 상태). GET /me/enrollments · /me/exam-info/summary */
import Link from 'next/link';
import { Trophy } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { ErrorBox, Spinner } from '@/components/ui';
import { ButtonLink, Empty, Num, PageHead, PlanTag, Tag, dLabel, type TagTone } from '@/components/demo-ui';
import { CertIcon } from '@/components/cert-art';
import { Bar } from '@/components/record';
import type { MyEnrollment } from '@/lib/challenges';

const VER: Record<string, [string, TagTone]> = {
  REVIEWING: ['합격 인증 검토 중', 'gold'], NEEDS_FIX: ['보완 요청', 'risk'], REJECTED: ['반려', 'risk'], APPROVED: ['합격 승인', 'clear'], FAILED: ['불합격', 'risk'],
};

export default function MyChallenges() {
  const { me, ready } = useAuth();
  const list = useApi<MyEnrollment[]>(me ? '/me/enrollments' : null);
  const ex = useApi<Record<string, number>>(me ? '/me/exam-info/summary' : null);
  if (!ready || (me && list.loading && !list.data)) return <Spinner />;
  if (!me) return <Empty title="로그인이 필요해요" desc="참여한 챌린지를 보려면 로그인해주세요." action={<ButtonLink href="/login?next=/my-challenges">로그인</ButtonLink>} />;
  if (list.error) return <ErrorBox message={list.error.message} onRetry={list.reload} />;
  const rows = (list.data ?? []).filter((e) => e.status !== 'CANCELLED');
  return (
    <div className="mx-auto max-w-3xl">
      <PageHead title="내 챌린지" desc="참여한 챌린지마다 기록이 따로 관리돼요." />
      {rows.length === 0 ? (
        <Empty icon={<Trophy size={36} />} title="아직 참여한 챌린지가 없어요" desc="첫 챌린지를 고르면 PLIT이 오늘 할 일부터 정리해드려요." action={<ButtonLink href="/">챌린지 둘러보기</ButtonLink>} />
      ) : (
        <ul className="space-y-3">
          {rows.map((e) => {
            const o = e.offering, p = e.record?.progress ?? 0, v = e.verification ? VER[e.verification.status] : null, regs = ex.data?.[e.id] ?? 0;
            return (
              <li key={e.id}>
                <Link href={`/dashboard/${e.id}`} className="flex items-center gap-4 rounded-2xl bg-surface p-4 transition hover:ring-2 hover:ring-ink-line md:p-5">
                  <CertIcon cert={{ id: o.certId, name: o.certName, field: o.field }} size={52} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5"><span className="font-bold">{o.certName}</span><PlanTag plan={e.plan} />{v && <Tag tone={v[1]}>{v[0]}</Tag>}</div>
                    <div className="mt-0.5 text-xs text-ink-mute">{o.round}</div>
                    <div className="mt-3"><Bar value={p} label={`${o.certName} 진도`} /></div>
                  </div>
                  <div className="shrink-0 text-right">
                    <Num value={Math.floor(p)} unit="%" className="text-3xl" />
                    <div className="num mt-1 text-sm font-bold text-ink-soft">{dLabel(o.examDaysLeft)}</div>
                  </div>
                </Link>
                <Link href={`/clear-management/${e.id}/exam-info`} className="xp-listrow">
                  <span className={`rf-pill rf-t-${regs ? 'cobalt' : 'mute'}`}>{regs ? '시험정보 등록완료' : '시험정보 미등록'}</span>
                  <span className="rf-fine">수험번호·시험일 관리 ›</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
