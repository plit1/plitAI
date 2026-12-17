'use client';
import { useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { Badge, Spinner } from '@/components/ui';
import { AdminError, AdminShell, fmtDate } from '@/components/admin';

interface O { id: string; certId: string; certName: string; round: string; status: string; opensAt: string | null; recruitEnd: string; examDate: string; free: { cap: number; joined: number }; premium: { cap: number; joined: number }; hidden?: boolean }
const STATUSES = ['draft', 'upcoming', 'open', 'closed', 'running', 'ended', 'cancelled'];
const STATUS_LABEL: Record<string, string> = { draft: '비공개', upcoming: '오픈 예정', open: '모집 중', closed: '모집 마감', running: '진행 중', ended: '종료', cancelled: '취소' };

type Tab = 'open' | 'upcoming' | 'closed' | 'draft' | 'cancelled' | 'hidden';
const TABS: { id: Tab; label: string }[] = [{ id: 'open', label: '모집 중' }, { id: 'upcoming', label: '오픈 예정' }, { id: 'closed', label: '마감' }, { id: 'draft', label: '비공개' }, { id: 'cancelled', label: '취소' }, { id: 'hidden', label: '숨김' }];

export default function Offerings() {
  const [status, setStatus] = useState<Tab>('open');
  const list = useApi<O[]>(`/admin/offerings?tab=${status}`);
  const certs = useApi<{ items: { id: string; name: string }[] }>('/certifications?sort=name');
  const [form, setForm] = useState({ id: '', certId: '', round: '', recruitEnd: '', examDate: '', durationDays: 56, status: 'open' as 'open' | 'upcoming', opensAt: '' });
  const [msg, setMsg] = useState<string | null>(null); const [err, setErr] = useState<{ code?: string; message: string } | null>(null);
  const run = async (fn: () => Promise<unknown>, ok: string) => { setErr(null); setMsg(null); try { await fn(); if (ok) setMsg(ok); list.reload(); } catch (e) { setErr(e instanceof ApiError ? e : { message: '처리하지 못했어요.' }); } };
  const kst = (d: string) => new Date(`${d}T00:00:00+09:00`).toISOString();

  return (
    <AdminShell title="챌린지 회차 관리">
      <form className="card grid gap-3 p-5 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); run(() => api('/admin/offerings', { method: 'POST', json: { ...form, recruitEnd: kst(form.recruitEnd), examDate: kst(form.examDate), opensAt: form.status === 'upcoming' && form.opensAt ? kst(form.opensAt) : undefined } }), form.status === 'upcoming' ? `회차 ${form.id} 오픈 예정 등록 (모집 시작일에 자동 오픈·알림 신청자에게 알림)` : `회차 ${form.id} 개설`); }}>
        <div><label htmlFor="cert" className="label">자격증</label><select id="cert" required className="input" value={form.certId} onChange={(e) => setForm({ ...form, certId: e.target.value, id: e.target.value ? `${e.target.value}-` : '' })}><option value="">선택</option>{certs.data?.items.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div><label htmlFor="oid" className="label">회차 ID (소문자·숫자·-)</label><input id="oid" required pattern="[a-z0-9-]{3,80}" className="input font-mono" value={form.id} onChange={(e) => setForm({ ...form, id: e.target.value })} /></div>
        <div><label htmlFor="round" className="label">회차명</label><input id="round" required className="input" placeholder="2027년 2회차" value={form.round} onChange={(e) => setForm({ ...form, round: e.target.value })} /></div>
        <div><label htmlFor="re" className="label">모집 마감일</label><input id="re" type="date" required className="input" value={form.recruitEnd} onChange={(e) => setForm({ ...form, recruitEnd: e.target.value })} /></div>
        <div><label htmlFor="ex" className="label">시험일</label><input id="ex" type="date" required className="input" value={form.examDate} onChange={(e) => setForm({ ...form, examDate: e.target.value })} /></div>
        <div><label htmlFor="du" className="label">기간(일)</label><input id="du" type="number" min={1} max={365} className="input" value={form.durationDays} onChange={(e) => setForm({ ...form, durationDays: Number(e.target.value) })} /></div>
        <div><label htmlFor="ost" className="label">공개 방식</label><select id="ost" className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as 'open' | 'upcoming' })}><option value="open">바로 모집 시작</option><option value="upcoming">오픈 예정 (알림 신청 받기)</option></select></div>
        {form.status === 'upcoming' && <div><label htmlFor="oa" className="label">모집 시작일 (이날 0시 자동 오픈)</label><input id="oa" type="date" required className="input" value={form.opensAt} onChange={(e) => setForm({ ...form, opensAt: e.target.value })} /></div>}
        <button className="btn-primary sm:col-span-3">{form.status === 'upcoming' ? '오픈 예정 등록' : '회차 개설'}</button>
      </form>
      {err && <AdminError code={err.code} message={err.message} />}{msg && <p role="status" className="text-sm text-clear-deep">{msg}</p>}
      <div className="flex flex-wrap gap-1" role="group" aria-label="상태">{TABS.map((t) => <button key={t.id} aria-pressed={status === t.id} onClick={() => setStatus(t.id)} className={`rounded-full px-3 py-1 text-xs ${status === t.id ? 'bg-ink text-white' : 'text-ink-mute'}`}>{t.label}</button>)}</div>
      {list.loading ? <Spinner /> : list.error ? <AdminError message={list.error.message} /> : (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-paper text-ink-mute"><tr><th className="p-2">회차</th><th className="p-2">모집 마감</th><th className="p-2">시험일</th><th className="p-2">플릿런</th><th className="p-2">부스터</th><th className="p-2">상태</th><th className="p-2">공개</th><th className="p-2">시험 연기·취소</th><th className="p-2">스터디룸</th></tr></thead>
            <tbody>{list.data!.length === 0 && <tr><td colSpan={9} className="p-6 text-center text-ink-mute">이 상태의 회차가 없어요.</td></tr>}{list.data!.map((o) => (
              <tr key={o.id} className="border-t border-ink-line/60">
                <td className="p-2"><p className="font-semibold">{o.certName}</p><p className="font-mono text-ink-mute">{o.id}</p></td>
                <td className="p-2">{o.opensAt && o.status === 'upcoming' && <p className="text-gold">오픈 {fmtDate(o.opensAt)}</p>}{fmtDate(o.recruitEnd)}</td><td className="p-2">{fmtDate(o.examDate)}</td>
                <td className="p-2">{o.free.joined}/{o.free.cap}</td><td className="p-2">{o.premium.joined}/{o.premium.cap}</td>
                <td className="p-2"><label className="sr-only" htmlFor={`st-${o.id}`}>{o.id} 상태</label>
                  <select id={`st-${o.id}`} className="rounded border border-ink-line bg-surface p-1" value={o.status} onChange={(e) => { if (window.confirm(`${o.id} 상태를 '${STATUS_LABEL[e.target.value] ?? e.target.value}'(으)로 바꿀까요?`)) run(() => api(`/admin/offerings/${o.id}`, { method: 'PATCH', json: { status: e.target.value } }), '상태 변경'); }}>
                    {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select> {o.status === 'cancelled' && <Badge tone="risk">취소</Badge>}</td>
                <td className="p-2">{o.status !== 'cancelled' && o.status !== 'ended' && (<span className="flex flex-col items-start gap-1">
                  <button className="text-cobalt underline" aria-label={`${o.id} 시험 연기`} onClick={() => {
                    const d = window.prompt(`새 시험일 (YYYY-MM-DD). 지금 ${fmtDate(o.examDate)}. 유효한 이용권은 새 시험일 + 30일까지 연장돼요(줄이지는 않음).`, ''); if (!d?.trim()) return;
                    const reason = window.prompt('변경 사유 (참여자 알림에 표시)', '공단 시험 일정 변경'); if (!reason?.trim()) return;
                    run(async () => { const r = await api<{ passesExtended: number; notified: number }>(`/admin/offerings/${o.id}/reschedule`, { method: 'POST', json: { examDate: kst(d.trim()), reason: reason.trim() } }); setMsg(`${o.id} 시험일 변경 · 이용권 ${r.passesExtended}건 연장 · 알림 ${r.notified}명`); }, '');
                  }}>시험 연기</button>
                  <button className="text-risk underline" aria-label={`${o.id} 회차 취소·환불`} onClick={() => {
                    const reason = window.prompt(`${o.id} 회차를 취소할까요? 결제한 이용권은 모두 전액 환불되고, 관리자 지급 이용권은 회수돼요. 사유를 입력하세요.`, ''); if (!reason?.trim()) return;
                    run(async () => { const r = await api<{ refunded: string[]; failed: string[]; revoked: number; notified: number }>(`/admin/offerings/${o.id}/cancel`, { method: 'POST', json: { reason: reason.trim() } }); setMsg(`${o.id} 취소 · 환불 ${r.refunded.length}건 · 회수 ${r.revoked}건 · 알림 ${r.notified}명${r.failed.length ? ` · 환불 실패 ${r.failed.length}건(다시 실행하면 재시도): ${r.failed.join(', ')}` : ''}`); }, '');
                  }}>회차 취소·환불</button></span>)}
                  {o.status === 'cancelled' && <button className="text-cobalt underline" aria-label={`${o.id} 환불 다시 시도`} onClick={() => run(async () => { const r = await api<{ refunded: string[]; failed: string[] }>(`/admin/offerings/${o.id}/cancel`, { method: 'POST', json: { reason: '환불 재시도' } }); setMsg(`${o.id} 환불 재시도 · 환불 ${r.refunded.length}건 · 실패 ${r.failed.length}건`); }, '')}>환불 다시 시도</button>}</td>
                <td className="p-2"><button className="text-cobalt underline" aria-label={`${o.id} ${o.hidden ? '다시 공개' : '목록에서 숨기기'}`} onClick={() => { if (window.confirm(o.hidden ? `${o.id} 회차를 다시 공개할까요?` : `${o.id} 회차를 회원 목록·상세에서 숨길까요? (이미 참여한 회원의 대시보드는 유지)`)) run(() => api(`/admin/offerings/${o.id}`, { method: 'PATCH', json: { hidden: !o.hidden } }), o.hidden ? `${o.id} 다시 공개` : `${o.id} 숨김`); }}>{o.hidden ? '다시 공개' : '숨기기'}</button></td>
                <td className="p-2"><button className="text-cobalt underline" onClick={() => { const v = window.prompt('스터디룸 종료 일시 (YYYY-MM-DD HH:mm, 비우면 예약 취소). 종료 후 7일 읽기 전용 → 채팅 삭제', ''); if (v === null) return; const closeAt = v.trim() ? new Date(v.trim().replace(' ', 'T') + ':00+09:00').toISOString() : null; run(() => api(`/admin/study-rooms/${o.id}`, { method: 'PATCH', json: { closeAt } }), closeAt ? `${o.id} 스터디룸 종료 예약` : `${o.id} 종료 예약 취소`); }}>종료 설정</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
