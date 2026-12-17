'use client';
import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { useRequireLogin } from '@/lib/use-login';
import { Button, ButtonLink, cx } from '@/components/demo-ui';
import { errText, Msg, XMsg } from '@/components/community';
import { JB_CERT_STATUS, JbCertChip, JbShell, JbSkeleton, JobProfile } from '@/components/jobs';

interface Settings { recommendConsent: boolean; recommendConsentAt: string | null; alerts: Record<'join' | 'clear' | 'deadline' | 'new', boolean> }
const fmtAt = (d: string) => new Date(d).toLocaleString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const ALERTS = [['join', '챌린지 참가 시 연관 직무 탐색 안내'], ['clear', '합격 인증 완료 시 채용공고 안내'], ['deadline', '관심공고 마감 임박 알림 (D-3)'], ['new', '내 조건에 맞는 신규 공고 알림']] as const;

function Toggle({ id, label, desc, checked, disabled, onChange }: { id: string; label: string; desc?: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={cx('jb-toggle', disabled && 'is-disabled')} htmlFor={id}>
      <span className="rf-grow"><strong>{label}</strong>{desc && <small>{desc}</small>}</span>
      <input id={id} type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="jb-switch" aria-hidden="true" />
    </label>
  );
}

/** 동의 관리 · 채용공고 알림 · 내 취업정보 삭제 (서버 저장 — 동의/철회 이력은 서버에 남음) */
function JobConsentAlerts({ onDeleted }: { onDeleted: () => Promise<void> }) {
  const { data: st, setData } = useApi<Settings>('/me/job-settings');
  const [msg, setMsg] = useState<Msg>(null); const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setMsg(null); setBusy(true);
    try { await fn(); if (ok) setMsg({ ok: true, text: ok }); } catch (e) { setMsg({ ok: false, text: errText(e) }); } finally { setBusy(false); }
  };
  if (!st) return <JbSkeleton />;
  const setConsent = (v: boolean) => run(async () => setData(await api<Settings>('/me/job-settings/consent', { method: 'PUT', json: { agreed: v } })), v ? '취업 추천 기능 이용에 동의했어요.' : '동의를 철회했어요. 맞춤 공고 계산을 멈췄어요.');
  const setAlert = (k: string, v: boolean) => run(async () => setData(await api<Settings>('/me/job-settings/alerts', { method: 'PUT', json: { [k]: v } })));
  const del = () => {
    if (!window.confirm('취업 희망정보를 삭제할까요?')) return;
    run(async () => {
      await api('/me/job-info', { method: 'DELETE' });
      setData(await api<Settings>('/me/job-settings')); await onDeleted();
    });
  };
  return (
    <>
      <section className="jb-sec rounded-2xl bg-surface" aria-labelledby="jb-consent">
        <h2 id="jb-consent" className="rf-h2">동의 관리</h2>
        <Toggle id="jb-c1" label="취업 추천 기능 이용 동의 (선택)" checked={st.recommendConsent} disabled={busy} onChange={setConsent}
          desc={`자격증 상태·희망 조건을 PLIT 안에서 맞춤 공고 계산에만 사용해요.${st.recommendConsentAt ? ` · 동의 ${fmtAt(st.recommendConsentAt)}` : ''}`} />
        <Toggle id="jb-c2" label="외부 기업·채용 플랫폼 개인정보 제공 동의 (별도)" checked={false} disabled onChange={() => {}}
          desc="이번 버전에서는 제공 기능이 없어 동의를 받지 않아요. 향후 도입 시 제공받는 자·항목·목적·보유기간을 따로 안내하고 별도로 동의를 받아요." />
      </section>
      <section className="jb-sec rounded-2xl bg-surface" aria-labelledby="jb-alerts">
        <h2 id="jb-alerts" className="rf-h2">채용공고 알림</h2>
        <p className="rf-fine">PLIT 알림함으로만 보내요 (이메일·문자 발송 없음). 참가·합격·신규 공고 알림은 취업 추천 기능에 동의한 경우에만 보내요.</p>
        {ALERTS.map(([k, label]) => <Toggle key={k} id={`jb-n-${k}`} label={label} checked={st.alerts[k]} disabled={busy} onChange={(v) => setAlert(k, v)} />)}
      </section>
      <section className="jb-sec jb-danger rounded-2xl bg-surface" aria-labelledby="jb-del">
        <h2 id="jb-del" className="rf-h2">내 취업정보 삭제</h2>
        <p className="rf-muted">희망 조건·본인 신고 자격증·관심공고·추천 동의·알림 설정을 삭제해요. 챌린지와 합격 인증 기록은 유지돼요.</p>
        <Button variant="danger" size="sm" disabled={busy} onClick={del}>취업정보 삭제</Button>
      </section>
      <XMsg r={msg} />
    </>
  );
}

type Form = Pick<JobProfile, 'regions' | 'roles' | 'experience' | 'employment'>;
const ROLE_BASE = ['사무행정', '시설관리', 'IT 개발', '안전관리', '회계사무'];
const toggle = (a: string[], v: string) => (a.includes(v) ? a.filter((x) => x !== v) : [...a, v]);
const pick = (p: JobProfile): Form => ({ regions: p.regions, roles: p.roles, experience: p.experience, employment: p.employment });

export default function JobSettings() {
  const { ready } = useRequireLogin('/jobs/settings');
  const { data, error, loading, reload, setData } = useApi<JobProfile>(ready ? '/me/job-profile' : null);
  const certList = useApi<{ items: { id: string; name: string }[] } | { id: string; name: string }[]>(ready ? '/certifications' : null);
  const [f, setF] = useState<Form | null>(null);
  const [roleTxt, setRoleTxt] = useState(''); const [claim, setClaim] = useState('');
  const [msg, setMsg] = useState<Msg>(null); const [cmsg, setCmsg] = useState<Msg>(null); const [delMsg, setDelMsg] = useState<Msg>(null); const [busy, setBusy] = useState(false);
  useEffect(() => { if (data && !f) setF(pick(data)); }, [data, f]);
  const roleOpts = useMemo(() => [...new Set([...ROLE_BASE, ...(f?.roles ?? [])])], [f?.roles]);
  if (!ready || loading || !f || !data) return <JbShell>{error ? <XMsg r={{ ok: false, text: error.message }} /> : <JbSkeleton />}{error && <Button size="sm" className="mt-2" onClick={reload}>다시 시도</Button>}</JbShell>;
  const all = certList.data ? (Array.isArray(certList.data) ? certList.data : certList.data.items) : [];
  const dirty = JSON.stringify(f) !== JSON.stringify(pick(data));
  const save = async () => {
    setMsg(null); setBusy(true);
    try { const r = await api<JobProfile>('/me/job-profile', { method: 'PUT', json: f }); setData(r); setF(pick(r)); setMsg({ ok: true, text: '취업 희망정보를 저장했어요. 맞춤 공고에 바로 반영돼요.' }); }
    catch (e) { setMsg({ ok: false, text: errText(e) }); } finally { setBusy(false); }
  };
  const setClaimed = async (certId: string, on: boolean) => {
    setCmsg(null);
    try {
      const r = await api<JobProfile['certs']>(`/me/cert-claims/${encodeURIComponent(certId)}`, { method: on ? 'PUT' : 'DELETE' });
      setData({ ...data, certs: r }); setClaim('');
      setCmsg({ ok: true, text: on ? "본인 신고로 추가했어요. 증빙 검증 전까지 '본인 신고'로 표시돼요." : '본인 신고 자격증을 삭제했어요.' });
    } catch (e) { setCmsg({ ok: false, text: errText(e) }); }
  };
  const addRole = () => { const v = roleTxt.trim(); if (v && !f.roles.includes(v) && f.roles.length < 10) setF({ ...f, roles: [...f.roles, v] }); setRoleTxt(''); };

  return (
    <JbShell>
      <h1 className="jb-h1 jb-page-title">취업 희망정보 설정</h1>
      <p className="rf-muted">입력한 정보는 PLIT 안의 채용공고 추천에만 사용해요. 이번 버전에서는 개인 프로필을 기업이나 외부 채용사이트에 자동으로 전달하지 않아요.</p>

      <section className="jb-sec rounded-2xl bg-surface" aria-labelledby="jb-cond">
        <h2 id="jb-cond" className="rf-h2">희망 조건</h2>
        <fieldset className="jb-fs">
          <legend className="jb-label">희망 직무</legend>
          <div className="jb-chips">{roleOpts.map((r) => <button key={r} type="button" aria-pressed={f.roles.includes(r)} className={cx('jb-rchip', f.roles.includes(r) && 'is-on')} onClick={() => setF({ ...f, roles: toggle(f.roles, r) })}>{r}</button>)}</div>
          <div className="jb-inline-add">
            <input className="rf-input" placeholder="직접 입력 (예: 설비보전)" maxLength={20} value={roleTxt} onChange={(e) => setRoleTxt(e.target.value)} aria-label="희망 직무 직접 입력"
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addRole(); } }} />
            <Button size="sm" variant="outline" onClick={addRole}>추가</Button>
          </div>
        </fieldset>
        <fieldset className="jb-fs">
          <legend className="jb-label">희망 근무지역</legend>
          <div className="jb-chips">{data.options.regions.map((r) => <button key={r} type="button" aria-pressed={f.regions.includes(r)} className={cx('jb-rchip', f.regions.includes(r) && 'is-on')} onClick={() => setF({ ...f, regions: toggle(f.regions, r) })}>{r}</button>)}</div>
        </fieldset>
        <fieldset className="jb-fs">
          <legend className="jb-label">경력 구분</legend>
          <div className="rf-seg" role="radiogroup" aria-label="경력 구분">
            {Object.entries(data.options.experience).map(([k, label]) => {
              const on = (f.experience ?? 'ANY') === k;
              return <button key={k} type="button" role="radio" aria-checked={on} className={cx('rf-seg-btn', on && 'is-on')} onClick={() => setF({ ...f, experience: k })}>{k === 'ANY' ? '무관' : label}</button>;
            })}
          </div>
        </fieldset>
        <fieldset className="jb-fs">
          <legend className="jb-label">고용형태</legend>
          <div className="jb-chips">{data.options.employment.map((r) => <button key={r} type="button" aria-pressed={f.employment.includes(r)} className={cx('jb-rchip', f.employment.includes(r) && 'is-on')} onClick={() => setF({ ...f, employment: toggle(f.employment, r) })}>{r}</button>)}</div>
        </fieldset>
        <div className="rf-row rf-mt16 flex flex-wrap items-center gap-2">
          <Button disabled={!dirty || busy} onClick={save}>저장하기</Button>
          {dirty && <Button variant="ghost" onClick={() => setF(pick(data))}>되돌리기</Button>}
        </div>
        <XMsg r={msg} />
      </section>

      <section className="jb-sec rounded-2xl bg-surface" aria-labelledby="jb-certs">
        <h2 id="jb-certs" className="rf-h2">자격증 상태</h2>
        <p className="rf-muted">챌린지 참여는 &lsquo;준비 중&rsquo;, 합격 인증(수험번호·증빙)이 승인되면 &lsquo;증빙 검증&rsquo;으로 바뀌어요. 직접 입력한 자격증은 &lsquo;본인 신고&rsquo;로만 표시되고 공식 검증된 자격증으로 표시되지 않아요.</p>
        {data.certs.length ? (
          <ul className="jb-certlist">
            {data.certs.map((c) => (
              <li key={c.certId}>
                <JbCertChip name={c.name} status={c.status} />
                <span className="rf-fine rf-grow">{JB_CERT_STATUS[c.status].desc}</span>
                {c.status === 'CLAIMED' ? <Button size="sm" variant="ghost" aria-label={`${c.name} 본인 신고 삭제`} onClick={() => setClaimed(c.certId, false)}>삭제</Button>
                  : c.status === 'PREPARING' ? <ButtonLink size="sm" variant="ghost" href="/my-challenges">합격 인증하기</ButtonLink> : null}
              </li>
            ))}
          </ul>
        ) : <p className="rf-fine">등록된 자격증이 없어요.</p>}
        <form className="jb-inline-add" onSubmit={(e) => { e.preventDefault(); if (claim) setClaimed(claim, true); }}>
          <select className="rf-input" value={claim} onChange={(e) => setClaim(e.target.value)} aria-label="본인 신고할 자격증">
            <option value="">보유 자격증 본인 신고…</option>
            {all.filter((c) => !data.certs.some((x) => x.certId === c.id)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <Button type="submit" size="sm" variant="outline" disabled={!claim}>추가</Button>
        </form>
        <XMsg r={cmsg} />
      </section>

      <JobConsentAlerts onDeleted={async () => { const r = await api<JobProfile>('/me/job-profile'); setData(r); setF(pick(r)); setDelMsg({ ok: true, text: '취업정보를 삭제했어요. 챌린지와 합격 인증 기록은 그대로예요.' }); }} />
      <XMsg r={delMsg} />
    </JbShell>
  );
}
