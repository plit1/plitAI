'use client';
import Link from 'next/link';
import { X } from 'lucide-react';
import { useApi } from '@/lib/use-api';
import { useRequireLogin } from '@/lib/use-login';
import { RfPill } from '@/components/booster';
import { ButtonLink, cx } from '@/components/demo-ui';
import { ddayLabel, fmtDate, isClosed, JbEmpty, JbError, JbShell, JbSkeleton, Job, useSaveJob } from '@/components/jobs';

export default function SavedJobs() {
  const { ready } = useRequireLogin('/jobs/saved');
  const { data, error, loading, reload, setData } = useApi<Job[]>(ready ? '/me/jobs/saved' : null);
  const save = useSaveJob();
  const rows = [...(data ?? [])].sort((a, b) => Number(isClosed(a)) - Number(isClosed(b)) || String(a.expiresAt ?? '9').localeCompare(String(b.expiresAt ?? '9')));
  return (
    <JbShell>
      <h1 className="jb-h1 jb-page-title">관심공고</h1>
      <p className="rf-muted">저장한 공고를 마감 순서로 모아 보여드려요. 마감된 공고는 아래로 내려가요.</p>
      {!ready || loading ? <JbSkeleton /> : error ? <JbError message={error.message} onRetry={reload} /> : rows.length ? (
        <ul className="jb-saved">
          {rows.map((j) => {
            const closed = isClosed(j);
            return (
              <li key={j.id} className={cx(closed && 'is-closed')} data-testid="job-card">
                <div className="rf-grow min-w-0">
                  <div className="jb-card-top">
                    {j.isDemo && <RfPill tone="gold">데모 공고</RfPill>}
                    <span className={cx('jb-dday', j.life === 'CLOSING_SOON' && 'is-urgent', closed && 'is-closed')}>{closed ? '마감' : ddayLabel(j.expiresAt)}</span>
                  </div>
                  <p className="jb-co">{j.companyName}</p>
                  {closed ? <p className="jb-title">{j.title}</p> : <Link className="jb-title" href={`/jobs/${encodeURIComponent(j.id)}`}>{j.title}</Link>}
                  <p className="jb-meta">{j.workLocation} · 마감 {j.expiresAt ? fmtDate(j.expiresAt) : '상시'}</p>
                </div>
                <button type="button" aria-label={`${j.title} 관심공고 해제`} className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl px-3 text-sm font-semibold text-ink-soft hover:text-ink"
                  onClick={async () => { const r = await save({ id: j.id, saved: true }); if (r === false) setData((data ?? []).filter((x) => x.id !== j.id)); }}>
                  <X size={16} aria-hidden />해제
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <JbEmpty title="저장한 관심공고가 없어요" desc="공고 카드의 북마크를 누르면 여기에 모여요." action={<ButtonLink href="/jobs" size="sm">추천 공고 보러 가기</ButtonLink>} />
      )}
    </JbShell>
  );
}
