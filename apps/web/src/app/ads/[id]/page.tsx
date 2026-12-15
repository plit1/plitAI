'use client';
/** 광고 상세·상담 신청 — 데모 v3.0 GxAdDetailPage. 서비스 내용 → 신청서 → 접수 (시연 버튼 없음) */
import { Check, CheckCircle2, Megaphone } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { adEvent, adSessionId } from '@/lib/ads';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { adCat, AdCampaign, AdCover } from '@/components/ads';
import { Button, ButtonLink, Empty, PageHead, Tag } from '@/components/demo-ui';
import { Spinner } from '@/components/ui';

export default function AdDetail() {
  const { id } = useParams<{ id: string }>(); const { me } = useAuth();
  const [placement, setPlacement] = useState('ad-detail');
  useEffect(() => { setPlacement(new URLSearchParams(window.location.search).get('p') ?? 'ad-detail'); }, []);
  const { data: c, error, loading } = useApi<AdCampaign>(`/ads/${id}`);
  const [step, setStep] = useState<'detail' | 'form' | 'done'>('detail');
  const [f, setF] = useState({ topic: '', name: '', phone: '', privacy: false, thirdParty: false });
  const [done, setDone] = useState<{ text: string; duplicate: boolean } | null>(null); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const started = useRef(false);
  if (loading) return <Spinner />;
  if (error || !c) return <Empty icon={<Megaphone size={36} />} title="광고를 찾을 수 없어요" desc="종료됐거나 주소가 잘못됐어요." action={<ButtonLink href="/">챌린지 목록으로</ButtonLink>} />;
  const cat = adCat(c);
  const start = () => { if (!started.current) { started.current = true; adEvent(c.id, 'FORM_START', placement); } };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(null); setBusy(true);
    try {
      const r = await api<{ message: string; duplicate: boolean }>(`/ads/${c.id}/leads`, { method: 'POST', json: { answers: { topic: f.topic }, consentPrivacy: f.privacy, consentThirdParty: f.thirdParty, sessionId: adSessionId(), placement, ...(c.collectsContact ? { name: f.name, phone: f.phone } : {}) } });
      setDone({ text: r.duplicate ? '이미 신청한 광고예요. 같은 신청은 한 번만 처리돼요.' : r.message, duplicate: r.duplicate }); setStep('done');
    } catch (e2) { setErr(e2 instanceof ApiError ? e2.message : '잠시 후 다시 시도해주세요.'); } finally { setBusy(false); }
  };
  return (
    <div className="mx-auto max-w-2xl">
      <PageHead title="" back={{ href: '/', label: '챌린지 목록' }} />
      <div className={`-mt-6 rounded-3xl p-2 gx-ad-card gx-ad-${cat.tone}`}>
        <div className="relative overflow-hidden rounded-2xl">
          <AdCover c={c} big className="aspect-[16/9] w-full" />
          <span className="gx-ad-badge absolute left-3 top-3">광고 · AD</span>
        </div>
        <div className="p-4 md:p-5">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-bold gx-ad-fg">{cat.label} 파트너</span><span className="text-ink-mute">·</span><span className="text-ink-soft">{c.advertiserName}</span>
            {c.isDemo && <Tag tone="mute">예시 광고주</Tag>}
          </div>
          <h1 className="mt-2 text-2xl font-bold leading-tight tracking-tight md:text-3xl">{c.title}</h1>
          <p className="mt-2 text-[15px] text-ink-soft">{c.description}</p>
        </div>
      </div>
      <p role="note" className="mt-4 rounded-xl border border-dashed border-gold px-4 py-2 text-sm font-semibold text-gold">{c.disclosure}</p>

      {step === 'detail' && (
        <>
          <section className="mt-4 rounded-2xl bg-surface p-5">
            <h2 className="font-bold">서비스 내용</h2>
            <ul className="mt-3 space-y-2 text-[15px]">{c.detail.map((d) => <li key={d} className="flex gap-2"><Check size={18} className="mt-0.5 shrink-0 gx-ad-fg" aria-hidden /> {d}</li>)}</ul>
          </section>
          <section className="mt-3 rounded-2xl bg-surface p-5">
            <h2 className="font-bold">상담 안내</h2>
            <ul className="mt-2 space-y-1.5 text-sm text-ink-soft">
              <li>· 이 영역은 협찬 광고이며 PLIT 자격증 챌린지가 아니에요. 신청해도 챌린지 참여·포인트·합격 보상에 영향이 없어요.</li>
              <li>· 상담은 광고주가 진행하며, 상담 내용과 상품·과정·채용에 대한 책임은 광고주에게 있어요.</li>
              <li>· {c.collectsContact ? '신청 시 동의한 항목만 광고주에게 전달돼요.' : '이 광고는 연락처를 받지 않아요.'}</li>
            </ul>
          </section>
          {me ? <Button size="lg" className="mt-4 w-full" onClick={() => { setStep('form'); start(); }} data-testid="ad-cta">{c.ctaText}</Button>
            : <ButtonLink href={`/login?next=/ads/${c.id}`} size="lg" className="mt-4 w-full">로그인하고 {c.ctaText}</ButtonLink>}
        </>
      )}

      {step === 'form' && (
        <form className="mt-4 space-y-3 rounded-2xl bg-surface p-5 md:p-6" onSubmit={submit} onFocusCapture={start} aria-label={`${c.ctaText} 신청서`}>
          <h2 className="mb-1 text-lg font-bold">{c.ctaText}</h2>
          <label className="rf-label" htmlFor="ad-topic">상담 주제</label>
          <select id="ad-topic" className="rf-input" required value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })}><option value="">선택해주세요</option>{c.topics.map((t) => <option key={t}>{t}</option>)}</select>
          {c.collectsContact ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <div><label className="rf-label" htmlFor="ad-name">이름</label><input id="ad-name" className="rf-input" maxLength={20} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
              <div><label className="rf-label" htmlFor="ad-phone">휴대전화</label><input id="ad-phone" className="rf-input" inputMode="tel" placeholder="010-0000-0000" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
            </div>
          ) : <p className="rf-fine">이 광고는 연락처를 받지 않아요.</p>}
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.privacy} onChange={(e) => setF({ ...f, privacy: e.target.checked })} />[필수] 상담 신청을 위한 개인정보 수집·이용에 동의해요</label>
          {c.collectsContact && <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.thirdParty} onChange={(e) => setF({ ...f, thirdParty: e.target.checked })} />[필수] 광고주({c.advertiserName})에게 이름·연락처·상담 주제 제공에 동의해요</label>}
          {err && <p role="alert" className="rf-msg is-err">{err}</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            <Button type="button" variant="outline" onClick={() => setStep('detail')}>이전으로</Button>
            <Button type="submit" disabled={busy || !f.topic || !f.privacy || (c.collectsContact && !f.thirdParty)}>신청하기</Button>
          </div>
        </form>
      )}

      {step === 'done' && done && (
        <section className="mt-4 rounded-2xl bg-surface p-6 text-center" role="status">
          <CheckCircle2 size={36} className="mx-auto text-clear-deep" aria-hidden />
          <p className="mt-3 text-lg font-bold">{done.duplicate ? '이미 신청한 광고예요' : '상담 신청이 접수됐어요'}</p>
          <p className="mt-3 text-sm text-ink-soft">{done.text}</p>
          <p className="mt-2 text-xs text-ink-mute">광고 신청은 챌린지 참여·포인트에 영향을 주지 않아요.</p>
          <div className="mt-5"><ButtonLink href="/" variant="outline">챌린지 목록으로</ButtonLink></div>
        </section>
      )}
      <p className="mt-4 text-center text-xs text-ink-mute">광고 · {c.advertiserName}{c.isDemo ? '은 예시 업체이며 실제 브랜드가 아니에요.' : ''} 커버는 자체 제작 일러스트예요.</p>
    </div>
  );
}
