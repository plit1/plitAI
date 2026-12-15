'use client';
import { useParams } from 'next/navigation';
import { useMemo } from 'react';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { CertPhoto } from '@/components/cert-art';
import { ButtonLink } from '@/components/demo-ui';
import { isClosed, JbCertChip, JbEmpty, JbError, JbJobList, JbProviderBanner, JbShell, JbSkeleton, Job, JobProfile, JOBS_POLICY } from '@/components/jobs';

export default function CertJobs() {
  const { certId } = useParams<{ certId: string }>(); const { me, ready } = useAuth();
  const cert = useApi<{ id: string; name: string; field: string }>(`/certifications/${encodeURIComponent(certId)}`);
  const { data, error, loading, reload, setData } = useApi<{ items: Job[]; total: number; keywords?: string[] }>(ready ? `/jobs?certId=${encodeURIComponent(certId)}&sort=match` : null);
  const prof = useApi<JobProfile>(me ? '/me/job-profile' : null);
  const offer = useApi<{ id: string }[]>(`/challenges?certId=${encodeURIComponent(certId)}`);
  const certs = prof.data?.certs ?? [];
  const mine = useMemo(() => new Set(certs.map((c) => c.certId)), [certs]);
  const my = certs.find((c) => c.certId === certId);
  const items = useMemo(() => [...(data?.items ?? [])].sort((a, b) => Number(isClosed(a)) - Number(isClosed(b)) || (b.match?.score ?? 0) - (a.match?.score ?? 0)), [data]);
  if (cert.error) return <JbShell><JbEmpty title="자격증 정보를 찾을 수 없어요" action={<ButtonLink href="/jobs">취업 메인으로</ButtonLink>} /></JbShell>;
  const c = cert.data; const offerId = offer.data?.[0]?.id;
  return (
    <JbShell>
      <section className="jb-cert-head">
        {c && <CertPhoto cert={c} className="h-16 w-16 shrink-0 rounded-2xl" />}
        <div className="rf-grow min-w-0">
          <p className="rf-eyebrow jb-eyebrow-ink">자격증별 추천 채용공고</p>
          <h1 className="jb-h1">{c ? `${c.name} 관련 직무 및 채용공고` : '자격증 관련 채용공고'}</h1>
          <div className="jb-chips">
            {my ? <JbCertChip name={my.name} status={my.status} /> : <span className="rf-fine">아직 내 자격증에 없어요</span>}
            {offerId && <ButtonLink href={`/challenges/${offerId}`} size="sm" variant="ghost">챌린지 보기 →</ButtonLink>}
          </div>
        </div>
      </section>
      {data?.keywords && data.keywords.length > 0 && (
        <section className="jb-kw rounded-2xl bg-surface">
          <p className="jb-label">추천 직무 키워드</p>
          <div className="jb-chips">{data.keywords.map((w) => <span key={w} className="jb-kw-chip">{w}</span>)}</div>
          <p className="rf-fine">이 키워드는 추천 검색용 예시일 뿐, 개별 공고의 필수 자격요건이나 법정 선임요건 충족을 보증하지 않아요.</p>
        </section>
      )}
      {data && <JbProviderBanner items={data.items} />}
      <div className="mt-4">
        {loading && !data ? <JbSkeleton /> : error ? <JbError message={error.message} onRetry={reload} /> : items.length ? (
          <JbJobList items={items} mine={mine} onChange={(id, saved) => data && setData({ ...data, items: data.items.map((j) => (j.id === id ? { ...j, saved } : j)) })} />
        ) : (
          <JbEmpty title={`${c?.name ?? '이 자격증'} 관련 공고가 아직 없어요`} desc="새 공고가 등록되면 이 화면에서 바로 볼 수 있어요." action={<ButtonLink href="/jobs" variant="outline" size="sm">전체 공고 보기</ButtonLink>} />
        )}
      </div>
      <p className="jb-policy">{JOBS_POLICY}</p>
    </JbShell>
  );
}
