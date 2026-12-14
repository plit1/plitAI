'use client';
/** 나의 시험정보 — 데모 v3.0 ExInfoCard·ExStageForm 과 같은 모양 (xp-·rf- 클래스). 수험번호는 서버 암호화 저장·마스킹 표시. */
import { useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { Button, ButtonLink, cx, dotDate } from './demo-ui';

export type Yn = 'UNKNOWN' | 'YES' | 'NO';
export interface ExamStage {
  key: string; label: string; final: boolean;
  examDate: string | null; examSource: string | null; applyStart: string | null; applyEnd: string | null; announce: string | null; scheduleSource: string | null;
  examIn: number | null; phase: string; status: string;
  reg: { masked: string; applied: Yn; ticket: Yn; consentVersion: string; updatedAt: string; history: { at: string; action: string; note: string }[] } | null;
}
export interface ExamInfo {
  enrollmentId: string; cert: { id: string; name: string; issuer: string }; round: string; plan: string;
  officialSite: { label: string; url: string } | null; method: string; consentVersion: string; verification: string | null; locked: boolean;
  stages: ExamStage[];
}

export const EX_STATUS: Record<string, [string, string]> = {
  NOT_REGISTERED: ['미등록', 'mute'], REGISTERED: ['등록완료', 'cobalt'], WAITING_FOR_RESULT: ['결과 대기', 'gold'],
  EVIDENCE_REQUIRED: ['증빙 필요', 'gold'], IN_REVIEW: ['합격 인증 심사 중', 'gold'], VERIFIED_PASS: ['합격 확인', 'clear'], VERIFIED_FAIL: ['불합격 확인', 'risk'],
};
const YN: [Yn, string][] = [['UNKNOWN', '선택 안 함'], ['YES', '예'], ['NO', '아니요']];
export const XPill = ({ s }: { s: string }) => { const v = EX_STATUS[s] ?? [s, 'mute']; return <span className={`rf-pill rf-t-${v[1]}`}>{v[0]}</span>; };
const day = (iso: string | null) => (iso ? dotDate(iso) : null);

/** 데모 exGuide */
export function examGuide(s: ExamStage) {
  const reg = !!s.reg;
  switch (s.phase) {
    case 'BEFORE_APPLY': return reg ? `수험번호 등록 완료 · 접수 시작 ${day(s.applyStart)}` : `원서접수 후 수험번호를 등록해 주세요 · 접수 시작 ${day(s.applyStart)}`;
    case 'APPLY_UNKNOWN': return reg ? '수험번호 등록 완료 · 원서접수 일정 확인 중' : '원서접수 후 수험번호를 등록해 주세요 · 접수 일정 확인 중';
    case 'APPLYING': return reg ? '원서접수 기간이에요 · 수험번호 등록 완료' : '지금은 원서접수 기간이에요. 접수했다면 수험번호를 등록해 두세요 (선택)';
    case 'AFTER_APPLY': return reg ? '수험표의 수험번호와 등록 정보가 같은지 확인해 주세요' : '접수가 끝났어요. 수험표의 수험번호를 등록해 주세요 (선택)';
    case 'D7': return reg ? `시험 D-${s.examIn} · 수험표를 다시 확인해 주세요` : `시험 D-${s.examIn} · 수험번호가 아직 등록되지 않았어요`;
    case 'AFTER_EXAM': return `시험이 끝났어요 · 합격 발표일 ${s.announce ? day(s.announce) : '확인 중'}`;
    case 'ANNOUNCE_DAY': return '오늘 합격 발표일이에요 · 자동 확인이 연동되지 않아 합격 증빙 제출이 필요해요';
    default: return '합격 발표가 끝났어요';
  }
}

/** CLEAR 관리 상단 카드 (데모 ExInfoCard) */
export function ExamInfoCard({ enrollmentId }: { enrollmentId: string }) {
  const [d, setD] = useState<ExamInfo | null>(null);
  useEffect(() => { api<ExamInfo>(`/enrollments/${enrollmentId}/exam-info`).then(setD).catch(() => setD(null)); }, [enrollmentId]);
  if (!d) return null;
  const hot = d.stages.some((s) => !s.reg && (s.phase === 'APPLYING' || s.phase === 'D7'));
  return (
    <section className={cx('xp-card', hot && 'is-hot')} aria-labelledby="ex-title">
      <div className="rf-sec-head">
        <div className="rf-row"><h2 id="ex-title" className="rf-h2">나의 시험정보</h2><span className="rf-pill rf-t-mute">플릿런·플릿 부스터 패스 공통</span></div>
        <ButtonLink href={`/clear-management/${enrollmentId}/exam-info`} size="sm" variant={hot ? 'primary' : 'outline'}>{d.stages.some((s) => s.reg) ? '시험정보 관리' : '수험번호 등록'}</ButtonLink>
      </div>
      <div className="xp-stage-grid">
        {d.stages.map((s) => (
          <div key={s.key} className="xp-stage">
            <div className="rf-row rf-between"><b>{d.cert.name} · {s.label}</b><XPill s={s.status} /></div>
            <dl className="xp-dl">
              <dt>회차</dt><dd>{d.round}</dd>
              <dt>시험일</dt><dd>{s.examDate ? `${day(s.examDate)} (${s.examSource})` : '확인 중'}</dd>
              <dt>합격발표</dt><dd>{s.announce ? day(s.announce) : '확인 중'}</dd>
              <dt>수험번호</dt><dd>{s.reg ? s.reg.masked : '미등록'}</dd>
            </dl>
            <p className="xp-guide">{examGuide(s)}</p>
          </div>
        ))}
      </div>
      <p className="rf-fine">등록하지 않아도 챌린지 참여·학습·스터디룸은 그대로 이용할 수 있어요.</p>
    </section>
  );
}

type Msg = { ok: boolean; text: string } | null;
const XMsg = ({ r }: { r: Msg }) => (r ? <p className={cx('rf-msg', r.ok ? 'is-ok' : 'is-err')} role={r.ok ? 'status' : 'alert'}>{r.text}</p> : null);

/** 단계별 등록·수정 폼 (데모 ExStageForm) */
export function ExamStageForm({ info, stage, onChange }: { info: ExamInfo; stage: ExamStage; onChange: (d: ExamInfo) => void }) {
  const reg = stage.reg, locked = info.locked;
  const [f, setF] = useState({ examNo: '', applied: reg?.applied ?? 'UNKNOWN', ticket: reg?.ticket ?? 'UNKNOWN', consent: false });
  const [editing, setEditing] = useState(!reg);
  const [shown, setShown] = useState<string | null>(null);
  const [r, setR] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);
  const base = `/enrollments/${info.enrollmentId}/exam-info/${stage.key}`;
  useEffect(() => { if (!shown) return; const t = setTimeout(() => setShown(null), 8000); return () => clearTimeout(t); }, [shown]);
  const fail = (e: unknown) => setR({ ok: false, text: e instanceof ApiError ? e.message : '처리하지 못했어요.' });

  const submit = async () => {
    setBusy(true); setR(null);
    try {
      const d = await api<ExamInfo>(base, { method: 'PUT', json: { examNo: f.examNo.trim(), applied: f.applied, ticket: f.ticket, ...(reg ? {} : { consent: f.consent }) } });
      setEditing(false); setF((x) => ({ ...x, examNo: '', consent: false })); setR({ ok: true, text: '저장했어요 · 수험번호는 가려서 표시돼요' }); onChange(d);
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  const reveal = async () => {
    if (shown) { setShown(null); return; }
    try { setShown((await api<{ examNo: string }>(`${base}/reveal`, { method: 'POST' })).examNo); } catch (e) { fail(e); }
  };
  const remove = async () => {
    if (!window.confirm(`${stage.label} 응시정보를 삭제할까요?`)) return;
    try { onChange(await api<ExamInfo>(base, { method: 'DELETE' })); setEditing(true); setR({ ok: true, text: '삭제했어요' }); } catch (e) { fail(e); }
  };

  return (
    <div className="xp-form">
      <div className="rf-row rf-between"><h3 className="rf-h2">{stage.label} 응시정보</h3><XPill s={stage.status} /></div>
      <dl className="xp-dl">
        <dt>시험일</dt><dd>{stage.examDate ? `${day(stage.examDate)} · ${stage.examSource}` : '확인 중'}</dd>
        <dt>원서접수</dt><dd>{stage.applyStart && stage.applyEnd ? `${day(stage.applyStart)} ~ ${day(stage.applyEnd)} (${stage.scheduleSource})` : '확인 중'}</dd>
        <dt>합격발표</dt><dd>{stage.announce ? `${day(stage.announce)} (${stage.scheduleSource})` : '확인 중'}</dd>
        <dt>검증 방식</dt><dd>자동 조회 미연동 → 합격 증빙 제출</dd>
      </dl>
      <p className="xp-guide">{examGuide(stage)}</p>

      {reg && !editing && (
        <div className="xp-saved">
          <div className="rf-row rf-between">
            <span>수험번호 <code className="xp-no">{shown ?? reg.masked}</code></span>
            <div className="rf-row">
              <Button size="sm" variant="ghost" onClick={reveal} aria-pressed={!!shown}>{shown ? '가리기' : '번호 보기 (8초)'}</Button>
              {!locked && <Button size="sm" variant="outline" onClick={() => setEditing(true)}>수정</Button>}
              {!locked && <Button size="sm" variant="ghost" onClick={remove}>삭제</Button>}
            </div>
          </div>
          <p className="rf-fine">접수 {YN.find((x) => x[0] === reg.applied)?.[1]} · 수험표 발급 {YN.find((x) => x[0] === reg.ticket)?.[1]} · 마지막 변경 {new Date(reg.updatedAt).toLocaleString('ko-KR')} · 동의 {reg.consentVersion}</p>
          {locked && <p className="rf-fine">합격 인증이 끝나 수정·삭제가 잠겼어요.</p>}
        </div>
      )}

      {editing && !locked && (
        <div className="xp-edit">
          <label className="rf-label" htmlFor={`exno-${stage.key}`}>수험번호 *</label>
          <input id={`exno-${stage.key}`} className="rf-input" value={f.examNo} maxLength={20} autoComplete="off" spellCheck={false}
            onChange={(e) => { setF((x) => ({ ...x, examNo: e.target.value })); setR(null); }}
            placeholder={reg ? '새 수험번호 입력' : '수험표에 적힌 번호 (영문·숫자·하이픈)'} />
          <div className="xp-two">
            <label className="rf-inline">시험 접수
              <select className="rf-input rf-sel-sm" value={f.applied} onChange={(e) => setF((x) => ({ ...x, applied: e.target.value as Yn }))}>{YN.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            </label>
            <label className="rf-inline">수험표 발급
              <select className="rf-input rf-sel-sm" value={f.ticket} onChange={(e) => setF((x) => ({ ...x, ticket: e.target.value as Yn }))}>{YN.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            </label>
          </div>
          <p className="rf-fine">공식 접수처: {info.officialSite ? <a href={info.officialSite.url} target="_blank" rel="noopener noreferrer" className="rf-cobalt">{info.officialSite.label}</a> : '확인 중 (확인된 주소만 연결해요)'}</p>
          {!reg && (
            <label className="xp-consent">
              <input type="checkbox" checked={f.consent} onChange={(e) => setF((x) => ({ ...x, consent: e.target.checked }))} />
              <span>수험번호 수집·이용 안내를 확인했고 동의해요 (필수)</span>
            </label>
          )}
          <XMsg r={r} />
          <div className="rf-row rf-mt8">
            <Button onClick={submit} disabled={busy || !f.examNo.trim() || (!reg && !f.consent)}>{reg ? '수정 저장' : '등록하기'}</Button>
            {reg && <Button variant="ghost" onClick={() => { setEditing(false); setR(null); }}>취소</Button>}
          </div>
        </div>
      )}
      {!editing && <XMsg r={r} />}

      {reg && (stage.status === 'EVIDENCE_REQUIRED' || (stage.final && stage.status === 'WAITING_FOR_RESULT')) && (
        <div className="rf-warn"><b>자동 확인이 연동되지 않았어요. </b>합격 증빙(성적 확인서 등)을 제출하면 운영 검토 후 인증돼요.
          <div className="rf-mt8"><ButtonLink href={`/verify/${info.enrollmentId}`} size="sm">합격 증빙 제출하기</ButtonLink></div>
        </div>
      )}
      {stage.status === 'VERIFIED_PASS' && <p className="rf-msg is-ok">합격 인증이 승인됐어요.</p>}
      {stage.status === 'VERIFIED_FAIL' && <p className="rf-msg is-err">불합격으로 확인됐어요. 이 응시 회차는 합격 리워드 대상이 아니에요.</p>}
      {reg && reg.history.length > 0 && (
        <details className="xp-hist">
          <summary>변경 이력 {reg.history.length}건</summary>
          <ol>{reg.history.slice().reverse().map((h, i) => <li key={i}><b>{h.note}</b> · {new Date(h.at).toLocaleString('ko-KR')}</li>)}</ol>
        </details>
      )}
    </div>
  );
}
