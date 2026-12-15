'use client';
import { useParams, useRouter } from 'next/navigation';
import { Bookmark, ChevronLeft, ExternalLink } from 'lucide-react';
import { useApi } from '@/lib/use-api';
import { Button, ButtonLink, Card, cx } from '@/components/demo-ui';
import { RfPill } from '@/components/booster';
import { indName, Meta, Program, SU_LIFE, suDday, SuEmpty, suFmtAt, suFmtDate, SuLevelPill, SuLoading, SuShell, SuTypePill, useSaveProgram } from '@/components/startup';

type Detail = Program & { eligibility: string; summary: string; notice: string };

export default function ProgramDetail() {
  const { id } = useParams<{ id: string }>(); const router = useRouter();
  const meta = useApi<Meta>('/startup/meta');
  const { data: p, error, loading, reload, setData } = useApi<Detail>(`/startup/programs/${id}`);
  const { toggle, err } = useSaveProgram(`/startup/programs/${id}`);
  if (loading) return <SuShell><div className="jb-skel jb-skel-lg" aria-busy="true" /></SuShell>;
  if (error || !p) {
    return (
      <SuShell>
        <div role="alert">
          <SuEmpty
            title={error?.status === 404 ? '지원사업을 찾을 수 없어요' : '지원사업을 불러오지 못했어요'}
            desc={error?.status === 404 ? '마감 후 정리되었거나 운영자가 숨긴 공고일 수 있어요.' : error?.message}
            action={<div className="rf-row">{error && error.status !== 404 && <Button size="sm" onClick={reload}>다시 시도</Button>}<ButtonLink href="/startup/programs" variant="outline" size="sm">목록으로</ButtonLink></div>}
          />
        </div>
      </SuShell>
    );
  }
  const m = meta.data;
  const closed = p.life === 'EXPIRED' || p.life === 'HIDDEN';
  const t = m?.supportTypes[p.supportType];
  const rows: [string, string][] = [
    ['지원 유형', t ? `${t.label} — ${t.desc}` : p.supportTypeLabel],
    ['지원 내용', p.summary || '미제공'],
    ['신청 자격 요약', p.eligibility || '미제공'],
    ['대상 지역', p.sigungu ? `${p.region} ${p.sigungu}` : p.region],
    ['대상 단계', p.targetStages.map((s) => m?.stages[s]?.label ?? s).join(', ')],
    ['대상 업종', p.industries.includes('ALL') ? '업종 무관' : p.industries.map((c) => indName(m, c)).join(', ')],
    ['접수 기간', `${suFmtDate(p.applyStart)} ~ ${suFmtDate(p.applyEnd)}`],
    ['상태', SU_LIFE[p.life] ?? p.life],
  ];
  return (
    <SuShell>
      <button type="button" className="jb-back" onClick={() => (window.history.length > 1 ? router.back() : router.push('/startup/programs'))}><ChevronLeft size={16} aria-hidden />목록으로</button>
      <section className="jb-detail-head">
        <div className="jb-card-top">
          {p.isDemo && <RfPill tone="gold">데모 공고</RfPill>}
          <SuTypePill type={p.supportType} label={p.supportTypeLabel} />
          <SuLevelPill level={p.match?.level} />
          <span className={cx('jb-dday', p.life === 'CLOSING_SOON' && 'is-urgent', closed && 'is-closed')}>{suDday(p)}</span>
        </div>
        <p className="jb-co">{p.agency}{p.isDemo && ' · 가상 기관'}</p>
        <h1 className="jb-h1">{p.title}</h1>
      </section>
      <div className="jb-detail-grid">
        <div className="jb-detail-main">
          <Card className="jb-sec">
            <section aria-labelledby="su-why">
              <h2 id="su-why" className="rf-h2">추천 이유</h2>
              {!p.match ? <p className="rf-muted">로그인하고 창업 희망정보를 저장하면 내 조건과 맞는 항목을 보여드려요.</p>
                : p.match.reasons.length ? <ul className="jb-reasons is-full">{p.match.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
                : <p className="rf-muted">내 조건과 직접 일치하는 항목이 없어요. 참고용 공고예요.</p>}
              <p className="rf-fine">정보 적합도일 뿐 선정·지원자격을 보장하지 않아요. 자격 요건은 원문 공고가 기준이에요.</p>
            </section>
          </Card>
          <Card className="jb-sec">
            <section aria-labelledby="su-sum">
              <h2 id="su-sum" className="rf-h2">공고 요약</h2>
              <dl className="jb-dl">{rows.map(([a, b]) => <div key={a}><dt>{a}</dt><dd className="whitespace-pre-wrap">{b}</dd></div>)}</dl>
            </section>
          </Card>
          <Card className="jb-sec">
            <section aria-labelledby="su-data">
              <h2 id="su-data" className="rf-h2">데이터 정보</h2>
              <dl className="jb-dl is-compact">
                <div><dt>출처</dt><dd>{p.isDemo ? 'PLIT 데모 공고 (가상 기관)' : 'PLIT 운영 등록 공고'}</dd></div>
                {p.updatedAt && <div><dt>최종 갱신</dt><dd>{suFmtAt(p.updatedAt)}</dd></div>}
                <div><dt>원문 링크</dt><dd className="break-all">{p.sourceUrl && !p.isDemo ? p.sourceUrl : <span className="jb-na">{p.isDemo ? '데모 공고라 없음' : '미제공'}</span>}</dd></div>
              </dl>
              <p className="rf-fine">원문에 없는 항목은 ‘미제공’으로 표시하고 추정값을 채우지 않아요.</p>
            </section>
          </Card>
        </div>
        <aside className="jb-detail-side">
          <Card className="jb-act">
            <Button variant={p.saved ? 'outline' : 'primary'} className="w-full" aria-pressed={!!p.saved} onClick={() => toggle(p, (saved) => setData({ ...p, saved }))}>
              <Bookmark size={16} aria-hidden fill={p.saved ? 'currentColor' : 'none'} />{p.saved ? '관심 공고 저장됨' : '관심 공고 저장'}
            </Button>
            {p.sourceUrl && !p.isDemo && !closed ? (
              <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-night px-4 text-[15px] font-semibold text-white hover:bg-black">
                <ExternalLink size={16} aria-hidden />공식 공고 원문 보기
              </a>
            ) : (
              <Button variant="dark" className="w-full" disabled><ExternalLink size={16} aria-hidden />{closed ? '접수 마감' : p.isDemo ? '데모 공고 · 원문 없음' : '원문 링크 미제공'}</Button>
            )}
            <p className="rf-fine">{p.notice}</p>
            {(p.supportType === 'GUARANTEE' || p.supportType === 'LOAN') && <ButtonLink href="/startup/funds" variant="ghost" size="sm" className="w-full">관할 신용보증재단 안내 보기</ButtonLink>}
            {err && <p className="rf-msg is-err" role="alert">{err}</p>}
          </Card>
        </aside>
      </div>
    </SuShell>
  );
}
