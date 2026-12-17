'use client';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MapPin, X } from 'lucide-react';
import { api } from '@/lib/api';
import { useRouter } from 'next/navigation';
import { errText, Msg, XMsg } from '@/components/community';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { Button, cx } from '@/components/demo-ui';
import { RfPill } from '@/components/booster';
import { Meta, SProfile, SuEmpty, SuError, SuLoading, SuSelect, SuShell } from '@/components/startup';

type Partner = Meta['partners'][number];
interface Inquiry { id: string; partnerName: string; service: string; region: string; timing: string; contact: string; status: string; statusLabel: string; isDemoPartner: boolean; createdAt: string; deliveryNote: string }
const TONE: Record<string, 'cobalt' | 'gold' | 'clear' | 'mute' | 'risk'> = { RECEIVED: 'cobalt', REVIEW: 'gold', CONTACTED: 'clear', DONE: 'mute', CANCELED: 'risk' };
const fmtAt = (d: string) => new Date(d).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

function InquiryModal({ partner, meta, prof, onClose }: { partner: Partner; meta: Meta; prof: SProfile | null; onClose: (done?: boolean) => void }) {
  const ref = useRef<HTMLElement>(null);
  const [f, setF] = useState({ service: partner.headline, region: prof?.sido ? `${prof.sido} ${prof.sigungu}`.trim() : '', timing: '', contact: '', memo: '', consent: false });
  const [msg, setMsg] = useState<Msg>(null); const [busy, setBusy] = useState(false);
  const closeRef = useRef(onClose); closeRef.current = onClose;
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null; ref.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') closeRef.current(); };
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('keydown', esc); prev?.focus?.(); };
  }, []);
  const go = async () => {
    if (!f.service.trim() || !f.region.trim() || !f.timing || !f.contact) { setMsg({ ok: false, text: '필수 항목을 모두 선택해 주세요.' }); return; }
    setBusy(true); setMsg(null);
    try { await api(`/startup/partners/${partner.id}/inquiries`, { method: 'POST', json: { ...f, memo: f.memo || undefined } }); onClose(true); }
    catch (e) { setMsg({ ok: false, text: errText(e) }); } finally { setBusy(false); }
  };
  return createPortal(
    <div className="su-modal-wrap">
      <div className="su-backdrop" onClick={() => onClose()} aria-hidden="true" />
      <section ref={ref} className="su-modal" role="dialog" aria-modal="true" aria-labelledby="su-inq-t" tabIndex={-1}>
        <div className="rf-sec-head">
          <h2 id="su-inq-t" className="rf-h2">상담 신청</h2>
          <button type="button" className="rf-icon-btn" aria-label="닫기" onClick={() => onClose()}><X size={18} aria-hidden /></button>
        </div>
        <p className="rf-fine">{partner.name} · {partner.categoryLabel}{partner.isDemo && ' · 예시 파트너 (가상 업체)'}</p>
        <div className="su-form">
          <label className="su-field" htmlFor="su-i-svc"><span className="jb-label">희망 서비스</span><input id="su-i-svc" className="rf-input" maxLength={40} value={f.service} onChange={(e) => setF({ ...f, service: e.target.value })} /></label>
          <label className="su-field" htmlFor="su-i-rg"><span className="jb-label">창업 예정 지역</span><input id="su-i-rg" className="rf-input" maxLength={40} placeholder="예: 경기 의정부시" value={f.region} onChange={(e) => setF({ ...f, region: e.target.value })} /></label>
          <SuSelect id="su-i-tm" label="예정 창업 시기" value={f.timing} placeholder="선택" options={meta.inquiry.timing} onChange={(v) => setF({ ...f, timing: v })} />
          <SuSelect id="su-i-ct" label="연락 받을 수단" value={f.contact} placeholder="선택" options={meta.inquiry.contact} onChange={(v) => setF({ ...f, contact: v })} />
          <label className="su-field su-span2" htmlFor="su-i-memo"><span className="jb-label">남길 말 (선택)</span><textarea id="su-i-memo" className="rf-input" rows={2} maxLength={300} value={f.memo} onChange={(e) => setF({ ...f, memo: e.target.value })} /></label>
        </div>
        <div className="su-consent">
          <dl className="jb-dl is-compact">
            {[['제공받는 자', partner.name], ['제공 목적', '창업 관련 상담 연락'], ['제공 항목', '희망 서비스·지역·예정 시기·연락 수단·남길 말'], ['보유 기간', '상담 종료 후 6개월 또는 동의 철회 시까지']].map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}
          </dl>
          <label className="su-check" htmlFor="su-i-ok">
            <input id="su-i-ok" type="checkbox" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} />
            <span>위 업체에 개인정보를 제공하는 데 동의해요 (선택 · 동의해야 신청할 수 있어요)</span>
          </label>
          <p className="rf-fine">자격증 취득 이력은 제공하지 않아요. 전화번호·이메일은 남길 말에 적지 마세요. {meta.inquiry.deliveryNote}</p>
        </div>
        <XMsg r={msg} />
        <div className="rf-row rf-mt12 flex gap-2">
          <Button disabled={!f.consent || busy} onClick={go}>동의하고 상담 신청</Button>
          <Button variant="ghost" onClick={() => onClose()}>취소</Button>
        </div>
      </section>
    </div>,
    document.body,
  );
}

function MyInquiries({ list, onCancel }: { list: Inquiry[] | undefined; onCancel: (id: string) => void }) {
  return (
    <section className="jb-sec rounded-2xl bg-surface" id="su-my-inq" aria-labelledby="su-my-inq-t">
      <div className="rf-sec-head"><h2 id="su-my-inq-t" className="rf-h2">내 상담 내역</h2></div>
      {!list ? <SuLoading /> : list.length ? (
        <ul className="su-inq" data-testid="my-inquiries">
          {list.map((q) => (
            <li key={q.id}>
              <div className="rf-grow">
                <div className="jb-card-top"><RfPill tone={TONE[q.status] ?? 'mute'}>{q.statusLabel}</RfPill>{q.isDemoPartner && <RfPill tone="gold">모의 접수</RfPill>}</div>
                <strong>{q.partnerName} · {q.service}</strong>
                <small className="rf-fine">{q.region} · {q.timing} · {q.contact} · 신청 {fmtAt(q.createdAt)} · 업체 전송 보류</small>
              </div>
              {['RECEIVED', 'REVIEW', 'CONTACTED'].includes(q.status) && <Button size="sm" variant="ghost" aria-label={`${q.partnerName} 상담 신청 취소`} onClick={() => onCancel(q.id)}>신청 취소</Button>}
            </li>
          ))}
        </ul>
      ) : <p className="rf-muted">아직 신청한 상담이 없어요.</p>}
    </section>
  );
}

function Partners() {
  const qs = useSearchParams();
  const { me } = useAuth();
  const { data, error, loading, reload } = useApi<Meta>('/startup/meta');
  const prof = useApi<SProfile>(me ? '/me/startup-profile' : null);
  const [cat, setCat] = useState(qs.get('cat') ?? 'ALL');
  const [mine, setMine] = useState(true);
  const router = useRouter();
  const inq = useApi<Inquiry[]>(me ? '/me/startup-inquiries' : null);
  const [open, setOpen] = useState<Partner | null>(null);
  const [note, setNote] = useState<Msg>(null);
  const cancel = async (id: string) => {
    if (!window.confirm('상담 신청을 취소할까요?')) return;
    try { await api(`/me/startup-inquiries/${id}/cancel`, { method: 'POST' }); inq.reload(); setNote({ ok: true, text: '상담 신청을 취소했어요.' }); }
    catch (e) { setNote({ ok: false, text: errText(e) }); }
  };
  const ask = (p: Partner) => { if (!me) { router.push('/login?next=/startup/partners'); return; } setNote(null); setOpen(p); };
  const sido = prof.data?.sido ?? '';
  const cats = useMemo(() => { const o = new Map<string, string>(); data?.partners.forEach((p) => o.set(p.category, p.categoryLabel)); return [...o]; }, [data]);
  if (loading) return <SuShell><SuLoading /></SuShell>;
  if (error || !data) return <SuShell><SuError message={error?.message ?? '잠시 후 다시 시도해주세요.'} onRetry={reload} /></SuShell>;
  const list = data.partners.filter((p) => (cat === 'ALL' || p.category === cat) && (!mine || !sido || p.regions.includes('전국') || p.regions.includes(sido)));
  return (
    <SuShell>
      <h1 className="jb-h1 jb-page-title">창업 파트너</h1>
      <p className="rf-muted">개업 준비에 필요한 업체에 상담을 신청할 수 있어요. 동의한 경우에만 신청 내용이 해당 업체로 전달돼요.</p>
      <p className="jb-banner is-demo" role="note">
        <span className="rf-grow">아래 업체는 화면 구성을 보여주기 위한 <b>예시</b>예요. 지금은 상담 신청을 PLIT 안에 <b>모의 접수</b>로만 기록하고, 제휴가 확정되기 전에는 개인정보를 업체로 보내지 않아요.</span>
        <RfPill tone="gold">예시</RfPill>
      </p>
      <div className="jb-tabs" role="tablist" aria-label="파트너 분야">
        {[['ALL', '전체'] as [string, string], ...cats].map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={cat === id} className={cx('jb-tab', cat === id && 'is-on')} onClick={() => setCat(id)}>{label}</button>
        ))}
      </div>
      {sido && (
        <label className="su-check su-mt8" htmlFor="su-p-mine">
          <input id="su-p-mine" type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />
          <span>{sido} 대응 업체만 보기</span>
        </label>
      )}
      {cat === 'REALTY' && <p className="jb-banner" role="note">점포 임대는 등록 공인중개사 제휴를 전제로 문의 연결까지만 제공할 예정이에요. PLIT은 중개하거나 중개보수를 받지 않아요.</p>}
      {list.length ? (
        <div className="jb-grid su-grid">
          {list.map((p) => (
            <article key={p.id} className="jb-card">
              <div className="jb-card-top">{p.isDemo && <RfPill tone="gold">예시 파트너</RfPill>}<RfPill tone="cobalt">{p.categoryLabel}</RfPill></div>
              <p className="jb-title">{p.name}</p>
              <p className="jb-meta"><MapPin size={14} aria-hidden />{p.regions.join('·')} · {p.headline}</p>
              <p className="rf-muted">{p.desc}</p>
              <div className="jb-card-foot">
                <span className="jb-fine-inline">{p.isDemo ? '가상 업체 · 실제 제휴사 아님' : '제휴 업체'}</span>
                <Button size="sm" aria-label={`${p.name} 상담 신청`} onClick={() => ask(p)}>상담 신청</Button>
              </div>
            </article>
          ))}
        </div>
      ) : <SuEmpty title="조건에 맞는 파트너가 없어요" desc="분야를 바꾸거나 지역 필터를 해제해 보세요." />}
      <XMsg r={note} />
      {me && <MyInquiries list={inq.data ?? undefined} onCancel={cancel} />}
      {open && <InquiryModal partner={open} meta={data} prof={prof.data ?? null} onClose={(done) => { setOpen(null); if (done) { inq.reload(); setNote({ ok: true, text: '상담 신청을 접수했어요. 지금은 업체에 전송하지 않고 접수 기록만 남겨요.' }); } }} />}
    </SuShell>
  );
}

export default function Page() { return <Suspense fallback={<SuShell><SuLoading /></SuShell>}><Partners /></Suspense>; }
