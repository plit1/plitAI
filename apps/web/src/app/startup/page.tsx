'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Check, Coins, FileText, Map as MapIcon, Megaphone } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { Button, ButtonLink, Card, cx } from '@/components/demo-ui';
import { RfPill } from '@/components/booster';
import {
  CERT_ST, indName, Meta, Program, SProfile, SuDemoBanner, SuEmpty, SuError, SuLegal, SuLoading, SuProgramCard, SuSelect, SuShell, useSaveProgram,
} from '@/components/startup';

type Form = { industry: string | null; sido: string; sigungu: string; stage: string; budget: string };
const KEYS: (keyof Form)[] = ['industry', 'sido', 'sigungu', 'stage', 'budget'];
const MARKET_ST: Record<string, [string, 'clear' | 'gold' | 'mute' | 'cobalt']> = { LINK_ONLY: ['공식 사이트 연결', 'cobalt'], NOT_CONFIGURED: ['연동 준비 중', 'gold'] };

export default function StartupHome() {
  const { me } = useAuth();
  const meta = useApi<Meta>('/startup/meta');
  const prof = useApi<SProfile>(me ? '/me/startup-profile' : null);
  const progs = useApi<{ items: Program[] }>(`/startup/programs?sort=${me ? 'match' : 'deadline'}`);
  const { toggle, err: saveErr } = useSaveProgram('/startup');
  const [f, setF] = useState<Form | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const fromProfile = (p: SProfile): Form => ({ industry: p.industry, sido: p.sido, sigungu: p.sigungu, stage: p.stage, budget: p.budget });
  useEffect(() => { if (prof.data && !f) setF(fromProfile(prof.data)); }, [prof.data, f]);

  const items = useMemo(() => progs.data?.items ?? [], [progs.data]);
  const recs = useMemo(() => (me ? items.filter((p) => p.match && (p.match.level === 'HIGH' || p.match.level === 'MID')) : items), [items, me]);
  if (meta.loading) return <SuShell><SuLoading /></SuShell>;
  if (meta.error) return <SuShell><SuError message={meta.error.message} onRetry={meta.reload} /></SuShell>;
  const m = meta.data!;
  const p = prof.data;
  const ind = p?.effectiveIndustry ?? null;
  const urgent = recs.filter((x) => x.life === 'CLOSING_SOON').length;
  const partnerN = m.partners.filter((x) => !p?.sido || x.regions.includes('전국') || x.regions.includes(p.sido)).length;
  const effInd = f ? f.industry ?? p?.suggestion?.industry ?? null : null;
  const dirty = !!(f && p) && KEYS.some((k) => (f[k] ?? '') !== ((fromProfile(p) as Form)[k] ?? ''));
  const sugCert = p?.suggestion ? p.certs.find((c) => c.certId === p.suggestion!.certId) : null;

  const save = async () => {
    if (!f) return;
    setMsg(null); setBusy(true);
    try {
      const r = await api<SProfile>('/me/startup-profile', { method: 'PUT', json: { ...f, sigungu: f.sido ? f.sigungu : '' } });
      prof.setData(r); setF(fromProfile(r)); progs.reload();
      setMsg({ ok: true, text: '창업 희망정보를 저장했어요. 추천이 새 조건으로 바뀌었어요.' });
    } catch (e) { setMsg({ ok: false, text: e instanceof ApiError ? e.message : '잠시 후 다시 시도해주세요.' }); } finally { setBusy(false); }
  };
  const onToggle = (x: Program) => toggle(x, (saved) => progs.setData({ ...progs.data!, items: items.map((y) => (y.id === x.id ? { ...y, saved } : y)) }));

  const cards = [
    { to: '/startup/programs', ic: <FileText size={20} aria-hidden />, t: '지원사업', big: progs.loading && !progs.data ? '…' : `${recs.length}건`, sub: urgent ? `마감 임박 ${urgent}건 포함` : me ? '내 업종·지역 기준 추천' : '접수 중인 공고', why: me && ind ? `${indName(m, ind)}·${p?.sido || '지역 미정'}·${m.stages[p?.stage ?? '']?.label ?? '관심'} 단계 기준` : me ? '업종을 정하면 더 정확해져요' : '로그인하면 내 조건으로 추천해요' },
    { to: '/startup/funds', ic: <Coins size={20} aria-hidden />, t: '창업자금·보증', big: p?.fund ? p.fund.name.replace('신용보증재단', '신보') : '지역 선택', sub: p?.fund ? '지원금/융자/보증 구분' : '시·도를 고르면 관할 재단을 연결해요', why: p?.fund ? `${p.fund.sido} 관할 지역신용보증재단` : '관할 재단은 시·도 기준이에요' },
    { to: '/startup/market', ic: <MapIcon size={20} aria-hidden />, t: '상권·점포', big: '공식 자료', sub: '소상공인365 상권분석 연결', why: '상가(상권)정보 API 연동 전 · PLIT 자체 수치 없음' },
    { to: '/startup/partners', ic: <Megaphone size={20} aria-hidden />, t: '마케팅·창업 파트너', big: `예시 ${partnerN}곳`, sub: '광고·간판·인테리어·POS', why: '제휴 확정 전 예시 화면 · 상담 접수 안 함' },
  ];

  return (
    <SuShell>
      <section className="su-hero">
        <p className="su-hero-eyebrow">자격증 취득부터 취업·창업까지</p>
        <h1 className="su-hero-title">내 자격증으로 창업 준비하기</h1>
        <p className="su-hero-desc">관련 업종의 지원사업, 자금·보증, 상권, 개업 준비를 한곳에서 살펴보세요.</p>
        <div className="su-awning" aria-hidden="true" />
        <p className="jb-hero-mod">PLIT STARTUP</p>
      </section>

      {!me ? (
        <Card className="su-setup">
          <div className="rf-sec-head"><h2 className="rf-h2">창업 희망정보</h2></div>
          <p className="rf-muted">로그인하면 내 자격증으로 관련 업종을 찾고, 업종·지역·단계에 맞는 지원사업을 추천해 드려요. 지원사업 목록은 로그인 없이 볼 수 있어요.</p>
          <div className="rf-row rf-mt12"><ButtonLink href="/login?next=/startup">로그인하고 맞춤 추천 받기</ButtonLink></div>
        </Card>
      ) : prof.error ? <SuError message={prof.error.message} onRetry={prof.reload} /> : !p || !f ? <SuLoading /> : (
        <Card className="su-setup">
          <section aria-labelledby="su-setup-t">
            <div className="rf-sec-head"><h2 id="su-setup-t" className="rf-h2">창업 희망정보</h2>{dirty && <RfPill tone="gold">저장 전 변경 있음</RfPill>}</div>
            <div className="su-setup-grid">
              <div>
                <p className="jb-label">내 자격증에서 찾은 관련 업종</p>
                {p.suggestion ? (
                  <ul className="su-maplist">
                    <li>
                      <span className={cx('jb-cert', 'is-mine', `is-${p.suggestion.status.toLowerCase()}`)}>{sugCert?.name ?? p.suggestion.certId}<small>{CERT_ST[p.suggestion.status]}</small></span>
                      <span className="su-arrow" aria-hidden="true">›</span>
                      <strong>{indName(m, p.suggestion.industry)}</strong>
                    </li>
                  </ul>
                ) : <p className="rf-fine">연결된 업종이 있는 자격증이 아직 없어요. 아래에서 관심 업종을 직접 골라 주세요.</p>}
                {p.suggestion && <p className="su-auto"><Check size={15} aria-hidden />자동 추천 · {indName(m, p.suggestion.industry)} — {p.suggestion.reason}</p>}
              </div>
              <fieldset className="jb-fs">
                <legend className="jb-label">희망 업종</legend>
                <div className="jb-chips">
                  {m.industries.map((i) => (
                    <button key={i.code} type="button" aria-pressed={effInd === i.code} className={cx('jb-rchip', effInd === i.code && 'is-on')} onClick={() => setF({ ...f, industry: i.code })}>{i.chip}</button>
                  ))}
                </div>
                {f.industry && p.suggestion && f.industry !== p.suggestion.industry && <button type="button" className="su-linkbtn" onClick={() => setF({ ...f, industry: null })}>자동 추천으로 되돌리기</button>}
              </fieldset>
              <div className="su-region">
                <SuSelect id="su-home-sido" label="시·도" value={f.sido} placeholder="시·도 선택" options={m.sido} onChange={(v) => setF({ ...f, sido: v, sigungu: v ? f.sigungu : '' })} />
                <label className="su-field" htmlFor="su-home-sgg">
                  <span className="jb-label">시·군·구</span>
                  <input id="su-home-sgg" className="rf-input su-select" maxLength={20} disabled={!f.sido} value={f.sigungu} placeholder={f.sido ? '예: 수원시' : '시·도를 먼저 선택'} onChange={(e) => setF({ ...f, sigungu: e.target.value })} />
                </label>
              </div>
              <div className="su-row2">
                <fieldset className="jb-fs">
                  <legend className="jb-label">창업 단계</legend>
                  <div className="rf-seg" role="radiogroup" aria-label="창업 단계">
                    {Object.entries(m.stages).map(([k, v]) => (
                      <button key={k} type="button" role="radio" aria-checked={f.stage === k} className={cx('rf-seg-btn', f.stage === k && 'is-on')} onClick={() => setF({ ...f, stage: k })}>{v.label}</button>
                    ))}
                  </div>
                </fieldset>
                <SuSelect id="su-budget" label="예상 예산 (선택)" value={f.budget} placeholder="입력 안 함" options={m.budgets.filter(Boolean)} onChange={(v) => setF({ ...f, budget: v })} />
              </div>
            </div>
            <div className="rf-row rf-mt12">
              <Button disabled={!dirty || busy} onClick={save}>저장하기</Button>
              {dirty && <Button variant="ghost" onClick={() => { setF(fromProfile(p)); setMsg(null); }}>되돌리기</Button>}
            </div>
            {msg && <p className={cx('rf-msg', msg.ok ? 'is-ok' : 'is-err')} role="status">{msg.text}</p>}
            <SuLegal />
          </section>
        </Card>
      )}

      <div className="su-core">
        {cards.map((c) => (
          <Link key={c.to} href={c.to} className="su-core-card">
            <span className="su-core-ic">{c.ic}</span>
            <span className="su-core-t">{c.t}</span>
            <strong className="su-core-big">{c.big}</strong>
            <span className="su-core-sub">{c.sub}</span>
            <small className="su-core-why">{c.why}</small>
          </Link>
        ))}
      </div>

      <section className="su-sec" aria-labelledby="su-rec-t">
        <div className="rf-sec-head"><h2 id="su-rec-t" className="rf-h2">{me ? '추천 지원사업' : '접수 중인 지원사업'}</h2><ButtonLink href="/startup/programs" size="sm" variant="ghost">전체 보기</ButtonLink></div>
        <SuDemoBanner items={items} />
        {progs.loading && !progs.data ? <SuLoading /> : progs.error ? <SuError message={progs.error.message} onRetry={progs.reload} /> : recs.length ? (
          <div className="jb-grid su-grid">{recs.slice(0, 3).map((x) => <SuProgramCard key={x.id} p={x} meta={m} onToggle={me ? onToggle : undefined} />)}</div>
        ) : (
          <SuEmpty title="조건에 맞는 지원사업이 아직 없어요" desc="업종·지역을 저장하거나 전체 공고에서 직접 찾아보세요." action={<ButtonLink href="/startup/programs" variant="outline" size="sm">전체 공고 보기</ButtonLink>} />
        )}
        {saveErr && <p className="rf-msg is-err" role="alert">{saveErr}</p>}
      </section>

      <div className="su-duo">
        <Link href="/startup/roadmap" className="su-mini">
          <span className="jb-label">나의 창업 로드맵</span>
          {p ? (
            <>
              <strong>{p.progress.done} / {p.progress.total}단계 완료</strong>
              <span className="su-bar" role="progressbar" aria-valuenow={Math.round((p.progress.done / p.progress.total) * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="로드맵 진행률"><span style={{ width: `${Math.round((p.progress.done / p.progress.total) * 100)}%` }} /></span>
              <small>체크리스트로 준비 순서를 관리해요</small>
            </>
          ) : <><strong>{m.roadmap.length}단계 체크리스트</strong><small>로그인하면 진행 상황이 저장돼요</small></>}
        </Link>
        <Link href="/startup/market" className="su-mini">
          <span className="jb-label">상권 분석 바로가기</span>
          <strong>{p?.sigungu ? `${p.sido} ${p.sigungu}` : p?.sido || '지역 미선택'}</strong>
          <small>{ind ? `${indName(m, ind)} 상권은 공식 상권분석 서비스에서 확인해요` : '업종·지역을 정하고 공식 자료를 확인해요'}</small>
        </Link>
      </div>

      <footer className="su-sources">
        <p className="jb-label">공식 출처 · 데이터 상태</p>
        <ul>
          <li><span>지원사업 · PLIT 운영 등록 공고 </span><RfPill tone="clear">운영 중</RfPill></li>
          <li><span>K-Startup·기업마당 공고 연동 </span><RfPill tone="gold">연동 준비 중</RfPill></li>
          {m.market.map((s) => (
            <li key={s.id}>
              <a className="jb-link" href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a>
              <span className="rf-fine"> · </span>
              <RfPill tone={MARKET_ST[s.status]?.[1] ?? 'mute'}>{MARKET_ST[s.status]?.[0] ?? s.status}</RfPill>
            </li>
          ))}
          <li><a className="jb-link" href="https://www.koreg.or.kr" target="_blank" rel="noopener noreferrer">지역신용보증재단</a><span className="rf-fine"> 보증 상담 · </span><RfPill tone="cobalt">공식 사이트 연결</RfPill></li>
        </ul>
        <p className="rf-fine">{m.notice} 추천은 정보 적합도일 뿐 선정이나 지원자격을 보장하지 않아요.</p>
      </footer>
    </SuShell>
  );
}
