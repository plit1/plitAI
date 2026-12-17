'use client';
import { useParams, useRouter } from 'next/navigation';
import { ReactNode } from 'react';
import { Bookmark, ChevronLeft, ExternalLink, MapPin } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { RfPill } from '@/components/booster';
import { Button, ButtonLink, cx } from '@/components/demo-ui';
import { ddayLabel, fmtAt, fmtDate, isClosed, JB_CERT_STATUS, JB_LEVEL, JB_PROVIDER, JbEmpty, JbShell, JbSkeleton, Job, JobProfile, openOriginal, useSaveJob } from '@/components/jobs';

type Detail = Job & { description: string; notice: string; providerJobId: string };
const LIFE_TXT: Record<string, string> = { ACTIVE: '모집 중', CLOSING_SOON: '마감 임박', EXPIRED: '마감', ARCHIVED: '정리됨' };

export default function JobDetail() {
  const { id } = useParams<{ id: string }>(); const router = useRouter(); const { me } = useAuth();
  const { data: j, error, loading, reload, setData } = useApi<Detail>(`/jobs/${encodeURIComponent(id)}`);
  const prof = useApi<JobProfile>(me ? '/me/job-profile' : null);
  const save = useSaveJob();
  const mineMap = new Map((prof.data?.certs ?? []).map((c) => [c.certId, c.status]));
  const prepCert = j ? [...j.requiredCerts, ...j.preferredCerts].find((c) => !mineMap.has(c.id)) : undefined;
  const offer = useApi<{ id: string }[]>(prepCert ? `/challenges?certId=${encodeURIComponent(prepCert.id)}` : null);

  if (loading) return <JbShell><JbSkeleton /></JbShell>;
  if (error || !j) return (
    <JbShell>
      <JbEmpty title={error?.status === 404 ? '공고를 찾을 수 없어요' : '공고를 불러오지 못했어요'} desc={error?.status === 404 ? '마감 후 정리되었거나 삭제된 공고일 수 있어요.' : error?.message}
        action={<div className="flex gap-2">{error?.status !== 404 && <Button size="sm" onClick={reload}>다시 시도</Button>}<ButtonLink href="/jobs" variant="outline" size="sm">목록으로</ButtonLink></div>} />
    </JbShell>
  );
  const lv = j.match ? JB_LEVEL[j.match.level] : null;
  const closed = isClosed(j);
  const v = (x: ReactNode) => (x == null || x === '' ? <span className="jb-na">미제공</span> : x);
  const certRow = (list: { id: string; name: string }[], kind: '필수' | '우대') => (list.length ? list.map((c) => (
    <span key={c.id} className={cx(kind === '필수' ? 'jb-req' : 'jb-pref', mineMap.has(c.id) && 'is-mine')}>{kind} {c.name}{mineMap.has(c.id) && ` · 내 자격증(${JB_CERT_STATUS[mineMap.get(c.id)!].label})`}</span>
  )) : v(null));
  const offerId = offer.data?.[0]?.id;

  return (
    <JbShell>
      <button type="button" className="jb-back" onClick={() => (window.history.length > 1 ? router.back() : router.push('/jobs'))}><ChevronLeft size={16} aria-hidden />목록으로</button>
      <section className="jb-detail-head">
        <div className="jb-card-top">
          {j.isDemo && <RfPill tone="gold">데모 공고</RfPill>}
          {lv && <RfPill tone={lv.tone}>{lv.label}</RfPill>}
          <span className={cx('jb-dday', j.life === 'CLOSING_SOON' && 'is-urgent', closed && 'is-closed')}>{ddayLabel(j.expiresAt)}</span>
        </div>
        <p className="jb-co">{j.companyName}{j.isDemo && ' · 가상 기업'}</p>
        <h1 className="jb-h1">{j.title}</h1>
        <p className="jb-meta"><MapPin size={14} aria-hidden />{j.workLocation} · {j.employmentType} · {j.experienceLabel || '미제공'}</p>
      </section>
      <div className="jb-detail-grid">
        <div className="jb-detail-main">
          <section className="jb-sec rounded-2xl bg-surface" aria-labelledby="jb-why">
            <h2 id="jb-why" className="rf-h2">추천 이유</h2>
            {!me ? <p className="rf-muted">로그인하면 내 자격증·희망 조건 기준의 추천 이유를 보여드려요.</p>
              : j.consent === false ? <p className="rf-muted">취업 추천 기능 이용에 동의하면 내 자격증·희망 조건 기준의 추천 이유를 보여드려요. <a className="font-semibold underline" href="/jobs/settings">동의 관리</a></p>
              : j.match && j.match.reasons.length ? <ul className="jb-reasons is-full">{j.match.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
                : <p className="rf-muted">내 자격증·희망 조건과 직접 일치하는 항목이 없어요. 참고용 공고예요.</p>}
            <p className="rf-fine">맞춤도는 자격증·직무 키워드·희망 조건 기준의 참고 등급이에요. 합격 가능성을 뜻하지 않아요.</p>
          </section>
          <section className="jb-sec rounded-2xl bg-surface"><h2 className="rf-h2">직무 내용</h2><p className="jb-body whitespace-pre-wrap">{v(j.description)}</p></section>
          <section className="jb-sec rounded-2xl bg-surface">
            <h2 className="rf-h2">모집 조건</h2>
            <dl className="jb-dl">
              {([
                ['근무지역', v(j.workLocation)], ['고용형태', v(j.employmentType)], ['경력', v(j.experienceLabel)], ['학력', v(j.education)], ['급여', v(j.salary)],
                ['필수 자격증', certRow(j.requiredCerts, '필수')], ['우대 자격증', certRow(j.preferredCerts, '우대')],
                ['관련 직무', j.categories.length ? j.categories.join(', ') : v(null)], ['게시일', fmtDate(j.postedAt)], ['마감일', j.expiresAt ? fmtDate(j.expiresAt) : '상시'],
              ] as [string, ReactNode][]).map(([dt, dd]) => <div key={dt}><dt>{dt}</dt><dd>{dd}</dd></div>)}
            </dl>
          </section>
          <section className="jb-sec rounded-2xl bg-surface">
            <h2 className="rf-h2">데이터 정보</h2>
            <dl className="jb-dl is-compact">
              {([
                ['출처', JB_PROVIDER[j.provider] ?? j.provider], ['원천 공고 ID', j.providerJobId], ['데이터 상태', LIFE_TXT[j.life] ?? j.life], ['최종 갱신', fmtAt(j.fetchedAt)],
                ['원본 링크', j.originalUrl && !j.isDemo ? j.originalUrl : <span className="jb-na">{j.isDemo ? '데모 공고라 없음' : '미제공'}</span>],
              ] as [string, ReactNode][]).map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}
            </dl>
            <p className="rf-fine">{j.notice} 원천에서 제공하지 않는 항목은 &lsquo;미제공&rsquo;으로 표시하고 추정값을 채용조건으로 표시하지 않아요.</p>
          </section>
        </div>
        <aside className="jb-detail-side">
          <div className="jb-act rounded-2xl bg-surface">
            <Button variant={j.saved ? 'outline' : 'primary'} className="w-full" aria-pressed={!!j.saved} onClick={async () => { const r = await save(j); if (r !== null) setData({ ...j, saved: r }); }}>
              <Bookmark size={16} aria-hidden />{j.saved ? '관심공고 저장됨' : '관심공고 저장'}
            </Button>
            <Button variant="dark" className="w-full" disabled={closed} onClick={() => openOriginal(j)}>
              <ExternalLink size={16} aria-hidden />{closed ? '모집 마감' : j.isDemo ? '원본 채용사이트 (데모 안내)' : '원본 채용사이트에서 지원'}
            </Button>
            <p className="rf-fine">{j.isDemo ? '데모 공고는 실제 채용사이트로 이동하지 않아요.' : '지원은 원본 채용사이트에서 진행돼요. PLIT은 회원 정보를 기업에 자동으로 전달하지 않아요.'}</p>
            {prepCert && offerId && <ButtonLink href={`/challenges/${offerId}`} variant="ghost" size="sm" className="w-full">{prepCert.name} 챌린지로 준비하기 →</ButtonLink>}
          </div>
        </aside>
      </div>
    </JbShell>
  );
}
