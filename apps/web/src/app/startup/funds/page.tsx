'use client';
import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { ButtonLink, Card, cx } from '@/components/demo-ui';
import { Meta, Program, SProfile, SU_SINBO_HUB, SuEmpty, SuError, SuLoading, SuProgramCard, SuSelect, SuShell, SuTypePill } from '@/components/startup';

const MONEY = ['GRANT', 'LOAN', 'GUARANTEE'];
interface Notice { id: string; sido: string; title: string; type: string; typeLabel: string; url: string | null; note: string | null; rate: string | null; limit: string | null; basis: string | null; createdAt: string }
const fmtDay = (d: string) => new Date(d).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });

function FundNotices({ sido, type }: { sido: string; type: string }) {
  const { data, error, loading, reload } = useApi<Notice[]>(sido ? `/startup/fund-notices?sido=${encodeURIComponent(sido)}` : null);
  const list = (data ?? []).filter((n) => type === 'ALL' || n.type === type);
  return (
    <Card className="jb-sec">
      <section aria-labelledby="su-notice-t">
        <h2 id="su-notice-t" className="rf-h2">{sido ? `${sido} 재단 안내 (관리자 등록)` : '재단 안내 (관리자 등록)'}</h2>
        {!sido ? <p className="rf-muted">시·도를 선택해 주세요.</p> : loading && !data ? <SuLoading /> : error ? <SuError message={error.message} onRetry={reload} /> : list.length ? (
          <ul className="su-notices" data-testid="fund-notices">
            {list.map((n) => (
              <li key={n.id}>
                <div className="jb-card-top"><SuTypePill type={n.type} label={n.typeLabel} /><span className="rf-fine">등록 {fmtDay(n.createdAt)}</span></div>
                <strong>{n.title}</strong>
                {n.note && <p className="rf-fine">{n.note}</p>}
                <dl className="su-ratebox">
                  {([['금리', n.rate], ['한도', n.limit]] as const).map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b && n.basis ? `${b} (출처·기준일 ${n.basis})` : '출처·기준일 확인 전이라 표시하지 않아요'}</dd></div>)}
                </dl>
                {n.url ? <a className="jb-link inline-flex items-center gap-1 text-sm" href={n.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} aria-hidden />재단 공지 원문</a> : <span className="rf-fine">원문 링크 미등록</span>}
              </li>
            ))}
          </ul>
        ) : <p className="rf-muted">등록된 안내가 없어요. 재단 공식 사이트에서 최신 공지를 확인하세요.</p>}
      </section>
    </Card>
  );
}

export default function Funds() {
  const { me } = useAuth();
  const meta = useApi<Meta>('/startup/meta');
  const prof = useApi<SProfile>(me ? '/me/startup-profile' : null);
  const progs = useApi<{ items: Program[] }>(`/startup/programs?sort=${me ? 'match' : 'deadline'}`);
  const [sido, setSido] = useState<string | null>(null);
  const [type, setType] = useState('ALL');
  useEffect(() => { if (sido === null && prof.data) setSido(prof.data.sido); }, [prof.data, sido]);
  if (meta.loading) return <SuShell><SuLoading /></SuShell>;
  if (meta.error) return <SuShell><SuError message={meta.error.message} onRetry={meta.reload} /></SuShell>;
  const m = meta.data!;
  const cur = sido ?? '';
  const fund = cur ? m.funds.find((f) => f.sido === cur) : null;
  const mine = !!prof.data?.sido && prof.data.sido === cur;
  const list = (progs.data?.items ?? []).filter((p) => MONEY.includes(p.supportType) && (type === 'ALL' || p.supportType === type) && (!cur || p.region === '전국' || p.region === cur));
  return (
    <SuShell>
      <h1 className="jb-h1 jb-page-title">창업자금·보증</h1>
      <p className="rf-muted">지원금은 갚지 않는 지원, 융자는 갚아야 하는 대출, 보증은 대출을 받기 위한 보증서예요. 세 가지를 나눠서 보여드려요.</p>
      <div className="su-typeboard">
        {MONEY.map((k) => m.supportTypes[k] && (
          <button key={k} type="button" aria-pressed={type === k} className={cx('su-typecard', type === k && 'is-on')} onClick={() => setType(type === k ? 'ALL' : k)}>
            <SuTypePill type={k} label={m.supportTypes[k].label} />
            <span>{m.supportTypes[k].desc}</span>
          </button>
        ))}
      </div>
      <Card className="jb-sec su-sinbo">
        <section aria-labelledby="su-sinbo-t">
          <div className="rf-sec-head">
            <h2 id="su-sinbo-t" className="rf-h2">관할 지역신용보증재단</h2>
            <div className="su-inline"><SuSelect id="su-f-sido" label="시·도" value={cur} placeholder="시·도 선택" options={m.sido} onChange={setSido} /></div>
          </div>
          {fund ? (
            <div className="su-sinbo-card" data-testid="sinbo-card">
              <div className="rf-grow">
                <strong>{fund.name}</strong>{mine && <span className="jb-fine-inline"> · 내 지역</span>}
                <p className="rf-fine">{cur} 소재 사업장의 보증 상담 기관이에요. 보증 상품·한도·지점·상담 예약은 재단 공식 사이트에서 확인하세요.</p>
              </div>
              <a href={fund.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-night px-3 text-sm font-semibold text-white hover:bg-black"><ExternalLink size={15} aria-hidden />공식 사이트 열기</a>
            </div>
          ) : <p className="rf-muted">시·도를 선택하면 관할 재단과 상담 경로를 연결해요.</p>}
          <p className="rf-fine">
            전국 통합 보증 API는 확인되지 않아 연동하지 않았어요. 재단 링크와 개별 안내는 관리자가 공식 페이지를 확인해 등록해요. 전체 재단 목록:{' '}
            <a className="jb-link" href={SU_SINBO_HUB[1]} target="_blank" rel="noopener noreferrer">{SU_SINBO_HUB[0]}</a>
          </p>
        </section>
      </Card>
      <FundNotices sido={cur} type={type} />
      <section className="su-sec" aria-labelledby="su-fp-t">
        <div className="rf-sec-head">
          <h2 id="su-fp-t" className="rf-h2">지원금·융자·보증 공고</h2>
          <ButtonLink href={`/startup/programs${type !== 'ALL' ? `?type=${type}` : ''}`} size="sm" variant="ghost">지원사업에서 더 보기</ButtonLink>
        </div>
        {progs.loading && !progs.data ? <SuLoading /> : progs.error ? <SuError message={progs.error.message} onRetry={progs.reload} /> : list.length ? (
          <div className="jb-grid su-grid">{list.slice(0, 6).map((p) => <SuProgramCard key={p.id} p={p} meta={m} compact />)}</div>
        ) : <SuEmpty title="이 유형의 공고가 없어요" desc="다른 유형이나 지역을 선택해 보세요." />}
      </section>
      <p className="jb-policy">PLIT은 개인 신용평가나 대출·보증 승인 가능성을 추정하지 않아요. 금리·한도·대상은 재단·기관의 공식 안내가 기준이에요.</p>
    </SuShell>
  );
}
