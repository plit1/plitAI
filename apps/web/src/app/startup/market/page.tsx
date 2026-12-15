'use client';
import { ExternalLink, ShieldCheck } from 'lucide-react';
import { useApi } from '@/lib/use-api';
import { ButtonLink, Card } from '@/components/demo-ui';
import { RfPill } from '@/components/booster';
import { Meta, SuError, SuLoading, SuShell } from '@/components/startup';

const ST: Record<string, [string, 'cobalt' | 'gold']> = { LINK_ONLY: ['공식 사이트', 'cobalt'], NOT_CONFIGURED: ['연동 준비 중', 'gold'] };
const ext = 'inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-ink-line bg-surface px-3 text-sm font-semibold text-ink hover:border-ink-mute';

export default function Market() {
  const { data, error, loading, reload } = useApi<Meta>('/startup/meta');
  if (loading) return <SuShell><SuLoading /></SuShell>;
  if (error || !data) return <SuShell><SuError message={error?.message ?? '잠시 후 다시 시도해주세요.'} onRetry={reload} /></SuShell>;
  const src = (id: string) => data.market.find((s) => s.id === id);
  const sbiz = src('SBIZ365'), reb = src('REB');
  return (
    <SuShell>
      <h1 className="jb-h1 jb-page-title">상권·점포</h1>
      <p className="rf-muted">업종별 상가 분포와 지역별 통계는 공식 상권 서비스에서 확인해요. 실제 임대 가능한 매물과 권리금·보증금은 공개 상권 API로 확인되지 않아 따로 안내해요.</p>
      <div className="jb-banner" role="note">
        <ShieldCheck size={18} aria-hidden />
        <div className="rf-grow"><strong>상가(상권)정보 API 미연결</strong><span> 공공데이터 키 발급·검토 전이라 PLIT 화면 안에 업소 수·임대료 같은 수치를 보여주지 않아요. 연동되면 같은 화면에서 공식 수치로 보여드려요.</span></div>
        <RfPill tone="gold">준비 중</RfPill>
      </div>
      <Card className="jb-sec">
        <section aria-labelledby="su-msrc">
          <h2 id="su-msrc" className="rf-h2">공식 상권 데이터</h2>
          <ul className="su-notices">
            {data.market.map((s) => (
              <li key={s.id}>
                <div className="jb-card-top"><RfPill tone={ST[s.status]?.[1] ?? 'gold'}>{ST[s.status]?.[0] ?? s.status}</RfPill></div>
                <strong>{s.name}</strong>
                <p className="rf-fine">{s.note}</p>
                <div><a className={ext} href={s.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} aria-hidden />{s.status === 'LINK_ONLY' ? '열기' : '데이터 안내 보기'}</a></div>
              </li>
            ))}
          </ul>
        </section>
      </Card>
      <div className="su-duo">
        <Card className="jb-sec">
          <section aria-labelledby="su-reb">
            <div className="rf-sec-head"><h2 id="su-reb" className="rf-h2">지역 임대료·공실률 통계</h2><RfPill tone="mute">통계</RfPill></div>
            <p className="rf-muted">한국부동산원 상업용부동산 임대동향 연동 전이에요. 지역 평균 통계이며 개별 점포의 임대 조건이 아니에요.</p>
            {reb && <a className={ext} href={reb.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} aria-hidden />공식 통계 안내</a>}
          </section>
        </Card>
        <Card className="jb-sec">
          <section aria-labelledby="su-shop">
            <div className="rf-sec-head"><h2 id="su-shop" className="rf-h2">임대 가능 점포</h2><RfPill tone="gold">제휴 준비 중</RfPill></div>
            <p className="rf-muted">실제 매물·권리금·보증금은 등록 공인중개사 제휴 이후 제공해요. PLIT은 중개하거나 중개보수를 받지 않아요.</p>
            <ButtonLink href="/startup/partners?cat=REALTY" size="sm" variant="outline">점포 임대 파트너(예시) 보기</ButtonLink>
          </section>
        </Card>
      </div>
      <Card className="jb-sec">
        <section aria-labelledby="su-more">
          <h2 id="su-more" className="rf-h2">더 자세한 상권분석</h2>
          <p className="rf-muted">매출·유동인구 등 상세 분석은 소상공인365에서 확인할 수 있어요. 공개되지 않은 원천 데이터는 PLIT이 직접 호출하지 않아요.</p>
          {sbiz && <a className={ext} href={sbiz.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} aria-hidden />소상공인365 열기</a>}
        </section>
      </Card>
    </SuShell>
  );
}
