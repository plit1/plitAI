'use client';
/** 챌린지 오픈런 — 데모 v3.0 OrOpenRunPage. 목표 인원·관심 수는 서버 값, 시연 보기 전환 없음 */
import { Flag, Lock, Plus, Search } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { errText } from '@/components/community';
import { Button, ButtonLink, cx, dotDate, Empty } from '@/components/demo-ui';
import { OR_PUBLIC, OrRequestCard, type OrReq, StPill } from '@/components/open-run';
import { ErrorBox, FIELD_LABEL, Spinner } from '@/components/ui';

const TABS: [string, string, string[]][] = [
  ['collect', '모집 중', ['COLLECTING', 'THRESHOLD_REACHED']], ['review', '개설 심사', ['UNDER_REVIEW']], ['opened', '오픈 완료', ['OPENED']], ['all', '전체', OR_PUBLIC],
];

export default function OpenRun() {
  const { me } = useAuth();
  const list = useApi<OrReq[]>('/open-run?sort=popular');
  const mine = useApi<{ interested: OrReq[]; requested: OrReq[] }>(me ? '/me/open-run' : null);
  const [tab, setTab] = useState('collect'); const [q, setQ] = useState(''); const [showForm, setShowForm] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (showForm) formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [showForm]);
  const interested = useMemo(() => new Set((mine.data?.interested ?? []).map((r) => r.id)), [mine.data]);
  const cur = TABS.find((t) => t[0] === tab)!;
  const qn = q.replace(/\s/g, '').toLowerCase();
  const items = (list.data ?? []).filter((r) => cur[2].includes(r.status) && (!qn || r.title.replace(/\s/g, '').toLowerCase().includes(qn)));
  const target = list.data?.find((r) => r.status === 'COLLECTING')?.targetCount ?? list.data?.[0]?.targetCount;
  const reload = () => { list.reload(); mine.reload(); };

  return (
    <div className="rf-page">
      <section className="rf-hero is-or">
        <div className="rf-hero-main">
          <p className="rf-eyebrow">챌린지 오픈런</p>
          <h1 className="rf-hero-title">보고 싶은 자격증 챌린지,<br />직접 열어주세요</h1>
          <p className="rf-hero-desc">원하는 자격증을 제안하거나 다른 회원의 요청에 「나도 참여하고 싶어요」를 눌러주세요. {target ? `${target}명이` : '목표 인원이'} 모이면 운영자가 개설 심사를 시작해요.</p>
          <div className="rf-row rf-mt12">
            <Button variant="clear" onClick={() => setShowForm(true)}><Plus size={16} aria-hidden />챌린지 제안하기</Button>
            {me && <span className="rf-hero-chip">내 관심 표시 {interested.size}건</span>}
          </div>
        </div>
      </section>
      <p className="rf-warn" role="note"><b>수요 표시예요. </b>관심 표시는 정식 챌린지 참여·결제·합격 포인트 적립이 아니며, 정식 챌린지 목록·검색·참여자 수에 포함되지 않아요.</p>
      <ol className="rf-flow" aria-label="오픈런 진행 과정">
        {[['제안', '자격증명으로 중복을 확인하고 제안해요'], ['운영 검토·공개', '금칙어·허위·중복을 검토 후 공개해요'], ['관심 모으기', '회원 1인 1표, 언제든 취소 가능'], [`${target ? `${target}명` : '목표 인원'} → 개설 심사`, '자동 개설이 아니라 심사가 시작돼요'], ['정식 오픈', '승인되면 정식 챌린지로 열리고 알림을 드려요']].map(([t, d], i) => (
          <li key={t}><span className="rf-step-n">{i + 1}</span><b>{t}</b><p className="rf-fine">{d}</p></li>
        ))}
      </ol>

      {showForm && (
        <div ref={formRef} className="rf-mt16">
          {me ? <ProposeForm onDone={() => { setShowForm(false); reload(); }} /> : (
            <section className="rf-gate rounded-2xl bg-surface p-6">
              <span className="rf-gate-ic"><Lock size={20} aria-hidden /></span>
              <h2 className="rf-h2">회원만 챌린지를 제안할 수 있어요</h2>
              <p className="rf-muted">요청 목록은 누구나 볼 수 있어요. 제안과 관심 표시는 로그인 후 가능해요.</p>
              <ButtonLink href="/login?next=/open-run">로그인</ButtonLink>
            </section>
          )}
          <Button variant="ghost" className="rf-mt8" onClick={() => setShowForm(false)}>닫기</Button>
        </div>
      )}

      <div className="rf-toolbar">
        <div className="rf-tabs" role="tablist" aria-label="요청 상태">
          {TABS.map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={cx('rf-tab', tab === id && 'is-on')} onClick={() => setTab(id)}>{l}</button>)}
        </div>
        <label className="rf-search"><Search size={16} aria-hidden /><span className="sr-only">요청 검색</span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="자격증 검색" /></label>
      </div>
      {list.loading ? <Spinner /> : list.error ? <ErrorBox message={list.error.message} onRetry={list.reload} /> : items.length === 0 ? (
        <Empty icon={<Flag size={36} />} title={qn ? '검색 결과가 없어요' : '아직 이 상태의 요청이 없어요'} desc="원하는 자격증이 없다면 직접 제안해 보세요." action={<Button onClick={() => setShowForm(true)}>챌린지 제안하기</Button>} />
      ) : (
        <div className="rf-req-grid">{items.map((r) => <OrRequestCard key={r.id} req={r} mine={interested.has(r.id)} loggedIn={!!me} onChanged={reload} />)}</div>
      )}

      {me && (mine.data?.requested.length ?? 0) > 0 && (
        <section className="rf-mt16 rounded-2xl bg-surface p-6">
          <h2 className="rf-h2">내가 제안한 챌린지</h2>
          <ul className="rf-list">
            {mine.data!.requested.map((r) => (
              <li key={r.id} className="rf-list-row">
                <span className="rf-grow"><b>{r.title}</b><span className="rf-fine"> · {dotDate(r.createdAt)}</span></span>
                <StPill s={r.status} />
                {r.reviewNote && <span className="rf-fine">사유: {r.reviewNote}</span>}
                {OR_PUBLIC.includes(r.status) && <ButtonLink href={`/open-run/${r.id}`} size="sm" variant="ghost">보기</ButtonLink>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

interface Cert { id: string; name: string; nextOffering: { id: string } | null }
function ProposeForm({ onDone }: { onDone: () => void }) {
  const [f, setF] = useState({ title: '', category: '', round: '', reason: '' });
  const [res, setRes] = useState<{ ok: boolean; text: string; certId?: string } | null>(null); const [busy, setBusy] = useState(false);
  const [sug, setSug] = useState<{ certs: Cert[]; reqs: OrReq[] }>({ certs: [], reqs: [] });
  const q = f.title.trim();
  useEffect(() => {
    if (q.length < 2) { setSug({ certs: [], reqs: [] }); return; }
    const t = setTimeout(async () => {
      try {
        const [c, r] = await Promise.all([api<{ items: Cert[] }>(`/certifications?q=${encodeURIComponent(q)}&take=3`), api<OrReq[]>(`/open-run?q=${encodeURIComponent(q)}`)]);
        setSug({ certs: c.items.slice(0, 3), reqs: r.slice(0, 3) });
      } catch { /* 제안 미리보기 실패는 무시 — 서버가 최종 검사 */ }
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  const set = (k: keyof typeof f, v: string) => { setF((x) => ({ ...x, [k]: v })); setRes(null); };
  const submit = async () => {
    setBusy(true); setRes(null);
    try {
      const r = await api<{ merged: boolean; request: OrReq }>('/open-run', { method: 'POST', json: { title: f.title, category: f.category, round: f.round || undefined, reason: f.reason || undefined } });
      setRes({ ok: true, text: r.merged ? `이미 요청된 자격증이라 관심에 함께했어요 (${r.request.interestCount}명).` : '요청을 등록했어요. 운영 검토 후 공개돼요.' });
      setF({ title: '', category: '', round: '', reason: '' });
      setTimeout(onDone, 1200);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'CERT_EXISTS') setRes({ ok: false, text: e.message, certId: (e.details as { certId: string }).certId });
      else setRes({ ok: false, text: errText(e, '등록하지 못했어요.') });
    } finally { setBusy(false); }
  };
  return (
    <section className="rf-form rounded-2xl bg-surface p-6">
      <h2 className="rf-h2">자격증 챌린지 제안하기</h2>
      <p className="rf-fine">운영자 검토 후 공개돼요. 연락처·이메일 등 개인정보는 입력하지 마세요.</p>
      <label className="rf-label" htmlFor="or-title">자격증명 *</label>
      <input id="or-title" className="rf-input" value={f.title} maxLength={60} onChange={(e) => set('title', e.target.value)} placeholder="예: 보세사, 빅데이터분석기사" autoComplete="off" />
      {(sug.certs.length > 0 || sug.reqs.length > 0) && (
        <div className="rf-suggest" role="status">
          {sug.certs.map((c) => <div key={c.id} className="rf-sug-row"><span className="rf-pill rf-t-dark">정식 운영 중</span><span className="rf-grow">{c.name}</span>{c.nextOffering && <ButtonLink href={`/challenges/${c.nextOffering.id}`} size="sm" variant="outline">챌린지 보기</ButtonLink>}</div>)}
          {sug.reqs.map((r) => <div key={r.id} className="rf-sug-row"><StPill s={r.status} /><span className="rf-grow">{r.title} · {r.interestCount}명</span><ButtonLink href={`/open-run/${r.id}`} size="sm" variant="outline">요청 보기</ButtonLink></div>)}
        </div>
      )}
      <label className="rf-label" htmlFor="or-cat">분류 *</label>
      <select id="or-cat" className="rf-input" value={f.category} onChange={(e) => set('category', e.target.value)}>
        <option value="">분류 선택</option>{Object.entries(FIELD_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      <label className="rf-label" htmlFor="or-round">희망 시험 회차·시기 (선택)</label>
      <input id="or-round" className="rf-input" value={f.round} maxLength={30} onChange={(e) => set('round', e.target.value)} placeholder="예: 2027년 1회" />
      <label className="rf-label" htmlFor="or-reason">요청 이유 (선택)</label>
      <textarea id="or-reason" className="rf-input" rows={3} value={f.reason} maxLength={300} onChange={(e) => set('reason', e.target.value)} placeholder="이 챌린지가 필요한 이유를 알려주세요." />
      <p className="rf-fine rf-right">{f.reason.length}/300</p>
      {res && (
        <div className={cx('rf-msg', res.ok ? 'is-ok' : 'is-err')} role={res.ok ? 'status' : 'alert'}>
          {res.text}{res.certId && <> · <Link className="font-semibold underline" href={`/finder?mode=search&q=${encodeURIComponent(f.title)}`}>자격증 찾기에서 보기</Link></>}
        </div>
      )}
      <Button size="lg" className="rf-full rf-mt12" disabled={busy || f.title.trim().length < 2 || !f.category} onClick={submit}>제안하기</Button>
    </section>
  );
}
