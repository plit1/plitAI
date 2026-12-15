'use client';
import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { useRequireLogin } from '@/lib/use-login';
import { Button, ButtonLink, cx } from '@/components/demo-ui';
import { errText, Msg, XMsg } from '@/components/community';
import { JB_CERT_STATUS, JbCertChip, JbShell, JbSkeleton, JobProfile } from '@/components/jobs';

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
  const [msg, setMsg] = useState<Msg>(null); const [cmsg, setCmsg] = useState<Msg>(null); const [busy, setBusy] = useState(false);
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

      <section className="jb-sec rounded-2xl bg-surface" aria-labelledby="jb-consent">
        <h2 id="jb-consent" className="rf-h2">개인정보 이용 안내</h2>
        <p className="rf-muted">자격증 상태·희망 조건은 로그인한 내 계정의 맞춤 공고 계산에만 사용해요.</p>
        <label className="jb-toggle is-disabled" htmlFor="jb-c2">
          <span className="rf-grow"><strong>외부 기업·채용 플랫폼 개인정보 제공 (별도)</strong><small>이번 버전에서는 제공 기능이 없어 동의를 받지 않아요. 향후 도입 시 제공받는 자·항목·목적·보유기간을 따로 안내하고 별도로 동의를 받아요.</small></span>
          <input id="jb-c2" type="checkbox" role="switch" checked={false} disabled readOnly />
          <span className="jb-switch" aria-hidden="true" />
        </label>
      </section>
    </JbShell>
  );
}
