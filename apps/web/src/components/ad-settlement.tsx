'use client';
import { useState } from 'react';
import { api, ApiError, currentToken, won } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { Badge, Spinner } from '@/components/ui';
import { AdminError } from '@/components/admin';

interface S {
  id: string; period: string; advertiserName: string; revision: number; creditCount: number; creditAmount: number; reversalCount: number; reversalAmount: number;
  supplyAmount: number; vatAmount: number; totalAmount: number; status: string; statusLabel: string; isDemo: boolean; bizNo: string | null; bizName: string | null;
  invoiceNo: string | null; invoiceIssuedAt: string | null; paidAt: string | null; voidReason: string | null; invoiceIntegration: { note: string };
}
const kstMonth = (offset: number) => { const d = new Date(Date.now() + 9 * 3600_000); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + offset); return d.toISOString().slice(0, 7); };
const today = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);

/** 광고주 월 정산 — 원장 집계 스냅샷 · 세금계산서는 요청/발행 결과 기록만 (전자 발행 외부 연동 대기) */
export function AdSettlements({ canEdit }: { canEdit: boolean }) {
  const [period, setPeriod] = useState(kstMonth(-1));
  const list = useApi<S[]>(`/admin/ads/settlements?period=${period}`);
  const [err, setErr] = useState<{ code?: string; message: string } | null>(null); const [ok, setOk] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>, done: string) => { setErr(null); setOk(null); try { await fn(); setOk(done); list.reload(); } catch (e) { setErr(e instanceof ApiError ? e : { message: '처리하지 못했어요.' }); } };
  const post = (path: string, json?: unknown) => api(`/admin/ads/settlements${path}`, { method: 'POST', json });
  const csv = async () => {
    const r = await fetch(`/api/v1/admin/ads/settlements/export.csv?period=${period}`, { headers: { Authorization: `Bearer ${currentToken()}` } });
    if (!r.ok) { setErr({ message: 'CSV 를 받지 못했어요.' }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = `plit-ad-settlement-${period}.csv`; a.click(); URL.revokeObjectURL(a.href);
  };
  const act = (s: S) => {
    const label = `${s.advertiserName} ${s.revision}차`;
    switch (s.status) {
      case 'DRAFT': return <button className="text-cobalt" aria-label={`${label} 확정`} onClick={() => run(() => post(`/${s.id}/confirm`), '정산을 확정했어요.')}>확정</button>;
      case 'CONFIRMED': return s.isDemo || s.totalAmount <= 0 ? <span className="text-ink-mute">{s.isDemo ? '데모 — 청구 없음' : '청구 금액 없음'}</span> : (
        <button className="text-cobalt" aria-label={`${label} 세금계산서 요청`} onClick={() => {
          const bizNo = window.prompt('광고주 사업자등록번호 (10자리)'); if (!bizNo) return;
          const bizName = window.prompt('상호', s.advertiserName); if (!bizName) return;
          run(() => post(`/${s.id}/invoice-request`, { bizNo, bizName }), '세금계산서 발행 요청을 기록했어요. 전자 발행은 외부에서 진행해 주세요.');
        }}>세금계산서 요청</button>);
      case 'INVOICE_REQUESTED': return (
        <button className="text-cobalt" aria-label={`${label} 승인번호 기록`} onClick={() => {
          const no = window.prompt('외부에서 발행한 세금계산서 승인번호'); if (!no) return;
          const at = window.prompt('발행일 (YYYY-MM-DD)', today()); if (!at) return;
          run(() => post(`/${s.id}/invoice-record`, { invoiceNo: no, issuedAt: at }), '승인번호를 기록했어요.');
        }}>승인번호 기록</button>);
      case 'INVOICED': return (
        <button className="text-cobalt" aria-label={`${label} 입금 확인`} onClick={() => { const at = window.prompt('입금일 (YYYY-MM-DD)', today()); if (at) run(() => post(`/${s.id}/paid`, { paidAt: at }), '입금 확인을 기록했어요.'); }}>입금 확인</button>);
      default: return null;
    }
  };
  return (
    <section className="card space-y-3 p-4" aria-labelledby="ad-st-h">
      <div className="flex flex-wrap items-end gap-2">
        <h2 id="ad-st-h" className="mr-auto text-sm font-bold">광고주 월 정산</h2>
        <label className="text-xs font-semibold text-ink-soft">정산 월<input type="month" className="input mt-1" value={period} onChange={(e) => e.target.value && setPeriod(e.target.value)} /></label>
        {canEdit && <button type="button" className="btn-ghost border border-ink-line" onClick={() => run(() => post('/generate', { period }), '정산 초안을 만들었어요.')}>정산 초안 만들기</button>}
        <button type="button" className="btn-ghost border border-ink-line" onClick={csv}>정산 CSV</button>
      </div>
      <p className="text-[11px] text-ink-mute">승인된 광고 DB 원장(인정 − 취소)을 한국 시간 월 기준으로 광고주별 집계해요. CPA 단가는 부가세 별도로 보고 부가세는 10% 원 미만 절사(세무 확인 전 잠정). 전자세금계산서 발행 시스템은 아직 연결하지 않아 요청·승인번호만 기록해요. 확정 후 오류는 무효 처리 후 다시 만들어요.</p>
      {ok && <p role="status" className="text-sm text-clear-deep">{ok}</p>}
      {err && <AdminError code={err.code} message={err.message} />}
      {list.loading && !list.data ? <Spinner /> : list.error ? <AdminError code={list.error.code} message={list.error.message} /> : (
        <div className="overflow-x-auto"><table className="w-full text-right text-xs">
          <thead className="bg-paper text-ink-mute"><tr><th className="p-2 text-left">광고주</th><th className="p-2">인정</th><th className="p-2">취소</th><th className="p-2">공급가액</th><th className="p-2">부가세</th><th className="p-2">합계</th><th className="p-2 text-left">상태</th><th className="p-2 text-left">처리</th></tr></thead>
          <tbody>{list.data!.length === 0 ? <tr><td colSpan={8} className="p-6 text-center text-ink-mute">이 달의 정산이 없어요.</td></tr> : list.data!.map((s) => (
            <tr key={s.id} className="border-t border-ink-line/60">
              <td className="p-2 text-left font-semibold">{s.advertiserName} <span className="font-normal text-ink-mute">{s.revision}차</span>{s.isDemo && <> <Badge tone="mute">데모</Badge></>}</td>
              <td className="p-2">{s.creditCount}건 · {won(s.creditAmount)}</td><td className="p-2">{s.reversalCount}건 · {won(s.reversalAmount)}</td>
              <td className="p-2 font-semibold">{won(s.supplyAmount)}</td><td className="p-2">{won(s.vatAmount)}</td><td className="p-2">{won(s.totalAmount)}</td>
              <td className="p-2 text-left">{s.statusLabel}{s.bizNo && <span className="block text-ink-mute">{s.bizName} · {s.bizNo}</span>}{s.invoiceNo && <span className="block text-ink-mute">승인 {s.invoiceNo}</span>}{s.voidReason && <span className="block text-ink-mute">사유: {s.voidReason}</span>}</td>
              <td className="p-2 text-left">{canEdit && <div className="flex flex-wrap gap-2">{act(s)}{!['PAID', 'VOID'].includes(s.status) && <button className="text-ink-mute underline" aria-label={`${s.advertiserName} ${s.revision}차 무효`} onClick={() => { const r = window.prompt('무효 사유'); if (r) run(() => post(`/${s.id}/void`, { reason: r }), '정산을 무효 처리했어요.'); }}>무효</button>}</div>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </section>
  );
}
