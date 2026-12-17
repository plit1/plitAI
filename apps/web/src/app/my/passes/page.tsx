'use client';
/**
 * MY › 플릿 부스터 패스 — 데모 v3.0 BpMyPassesPage 구성.
 * 보유 이용권 · 연결 시험 · 이용 종료일 · 구매/환불 상태 · 결제 내역. 환불은 기존 서버 흐름(결제 후 환불 가능 기간 이내)을 그대로 쓴다.
 */
import { useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { useRequireLogin } from '@/lib/use-login';
import { ErrorBox, Spinner } from '@/components/ui';
import { Button, ButtonLink, dotDate, Empty, PageHead, won } from '@/components/demo-ui';
import { CertIcon } from '@/components/cert-art';
import { BP_SRC, BpPill, passStatus } from '@/components/booster';

interface Pass { id: string; certId: string; offeringId: string; orderId: string | null; source: string; status: string; startAt: string; expiresAt: string; revokedAt: string | null; createdAt: string; offering: { id: string; round: string; examDate: string; status: string; hidden: boolean; cert: { name: string; field: string } }; adjustments?: { kind: string; afterExpiresAt: string; createdAt: string }[] }
interface Order { orderNo: string; productName: string; offeringId: string; amount: number; method: string | null; status: string; approvedAt: string | null; refundedAmount: number; refundedAt: string | null; createdAt: string; pass: { id: string; status: string; expiresAt: string } | null }
interface Enr { id: string; plan: string; effectivePlan: string; status: string; offering: { id: string } }

const fmtTime = (iso: string) => { const k = new Date(new Date(iso).getTime() + 9 * 3600000); return `${dotDate(iso)} ${String(k.getUTCHours()).padStart(2, '0')}:${String(k.getUTCMinutes()).padStart(2, '0')}`; };
const METHOD: Record<string, string> = { 카드: '신용·체크카드', 간편결제: '간편결제', 계좌이체: '계좌이체', MOCK: '테스트 결제' };

export default function MyPasses() {
  const { ready } = useRequireLogin('/my/passes');
  const { reload: reloadMe } = useAuth();
  const passes = useApi<Pass[]>(ready ? '/payments/me/passes' : null);
  const orders = useApi<Order[]>(ready ? '/payments/me/orders' : null);
  const enrs = useApi<Enr[]>(ready ? '/me/enrollments' : null);
  const policy = useApi<{ refundDays: number }>('/policy/plans');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  if (!ready || passes.loading || orders.loading) return <Spinner />;
  if (passes.error || orders.error) return <ErrorBox message={(passes.error ?? orders.error)!.message} onRetry={() => { passes.reload(); orders.reload(); }} />;
  const refundDays = policy.data?.refundDays ?? 7;
  const orderOf = (p: Pass) => orders.data!.find((o) => o.pass?.id === p.id);
  const refund = async (o: Order) => {
    if (!window.confirm(`${won(o.amount)} 결제를 환불할까요? 이용권이 회수되고, 이 이용권으로 참여 중인 챌린지는 플릿런으로 전환돼요.`)) return;
    setMsg(null);
    try { await api(`/payments/orders/${o.orderNo}/refund`, { method: 'POST' }); setMsg({ ok: true, text: '환불을 완료했어요. 결제 상태가 환불 완료로 바뀌었어요.' }); passes.reload(); orders.reload(); enrs.reload(); reloadMe(); }
    catch (e) { setMsg({ ok: false, text: e instanceof ApiError ? e.message : '환불하지 못했어요.' }); }
  };
  return (
    <div className="mx-auto max-w-3xl">
      <PageHead title="플릿 부스터 패스" desc="보유 이용권 · 연결 시험 · 이용 종료일 · 구매/환불 상태" back={{ href: '/my', label: 'MY' }} />
      <p className="bp-demo-note"><b>안내</b> 결제 후 {refundDays}일 이내에는 여기서 직접 환불할 수 있어요. 그 이후에는 고객센터로 문의해주세요. 테스트 결제 환경에서는 실제로 청구되지 않아요.</p>
      {msg && <p role="status" className={`rf-msg ${msg.ok ? 'is-ok' : 'is-err'}`}>{msg.text}</p>}
      {passes.data!.length === 0 ? (
        <Empty title="아직 이용권이 없어요" desc="AI 기본 분석은 무료로 이용할 수 있어요." action={<ButtonLink href="/ai">AI 분석 해보기</ButtonLink>} />
      ) : (
        <ul className="bp-list">
          {passes.data!.map((p) => {
            const o = p.offering, y = orderOf(p), st = passStatus(p), e = enrs.data?.find((x) => x.offering.id === p.offeringId && x.status !== 'CANCELLED');
            const days = y?.approvedAt ? (Date.now() - Date.parse(y.approvedAt)) / 86400000 : Infinity;
            const canRefund = !!y && y.status === 'PAID' && days <= refundDays;
            return (
              <li key={p.id} className="bp-card">
                <div className="rf-row rf-between">
                  <div className="rf-row"><CertIcon cert={{ id: p.certId, name: o.cert.name, field: o.cert.field }} size={40} /><div><b>{o.cert.name}</b><div className="rf-fine">{o.round}</div></div></div>
                  <BpPill st={st} />
                </div>
                <dl className="bp-dl">
                  <dt>이용 기간</dt><dd>{`${dotDate(p.startAt)} ~ ${dotDate(p.expiresAt)}`}</dd>
                  <dt>연결 시험</dt><dd>{`${o.round} · 시험일 ${dotDate(o.examDate)}`}</dd>
                  {o.status === 'cancelled' ? <><dt>회차 상태</dt><dd className="bp-err-t">시험 취소 · 이용권 취소·전액 환불</dd></>
                    : p.adjustments?.[0]?.kind === 'POSTPONE' && <><dt>회차 상태</dt><dd className="bp-warn-t">시험 연기 · 운영자가 이용 기간을 조정했어요</dd></>}
                  <dt>취득 경로</dt><dd>{BP_SRC[p.source] ?? p.source}</dd>
                  <dt>구매 · 환불</dt><dd>{y ? <>{`${won(y.amount)} · ${y.method ? METHOD[y.method] ?? y.method : '결제'} · `}<BpPill st={y.status} /></> : '결제 없음'}</dd>
                  <dt>챌린지 참여</dt><dd>{e ? (e.effectivePlan === 'PREMIUM' ? '플릿 부스터 패스로 참여 중' : '플릿런으로 참여 중') : '미참여'}</dd>
                </dl>
                <div className="rf-row rf-mt12">
                  {st === 'ACTIVE' && !e && !o.hidden && o.status === 'open' && <ButtonLink href={`/challenges/${o.id}/join?plan=PREMIUM`} size="sm">챌린지 참여</ButtonLink>}
                  <ButtonLink href={`/ai?session=${p.offeringId}`} size="sm" variant="outline">AI 분석</ButtonLink>
                  {st === 'ACTIVE' && y && <Button size="sm" variant="ghost" disabled={!canRefund} title={canRefund ? '' : `결제 후 ${refundDays}일이 지나 직접 환불할 수 없어요`} onClick={() => refund(y)}>환불 요청</Button>}
                  <Button size="sm" variant="ghost" onClick={() => setOpen(open === p.id ? null : p.id)}>{open === p.id ? '이력 닫기' : '상태 이력'}</Button>
                </div>
                {st === 'ACTIVE' && y && !canRefund && <p className="rf-fine rf-mt8">결제 후 {refundDays}일이 지나 직접 환불할 수 없어요. 고객센터로 문의해주세요.</p>}
                {open === p.id && (
                  <ul className="rf-log rf-mt8">
                    {y && <li><code>ORDER</code> {fmtTime(y.createdAt)} · 주문 생성 · {y.orderNo}</li>}
                    {y?.approvedAt && <li><code>PAY:PAID</code> {fmtTime(y.approvedAt)} · 결제 승인 · 서버 확인</li>}
                    <li><code>ACTIVE</code> {fmtTime(p.createdAt)} · 이용권 발급</li>
                    {y?.refundedAt && <li><code>PAY:REFUNDED</code> {fmtTime(y.refundedAt)} · 환불 {won(y.refundedAmount)}</li>}
                    {p.revokedAt && <li><code>REVOKED</code> {fmtTime(p.revokedAt)} · 이용권 회수</li>}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <h2 className="rf-h2 bp-mt24">결제 내역</h2>
      <div className="rf-table-wrap bp-mt8">
        <table className="bp-table">
          <thead><tr><th>주문번호</th><th>상품</th><th>금액</th><th>상태</th><th>생성</th></tr></thead>
          <tbody>
            {orders.data!.length === 0 ? <tr><td colSpan={5}>결제 내역이 없어요</td></tr> : orders.data!.map((y) => (
              <tr key={y.orderNo}><td><code>{y.orderNo}</code></td><td>{y.productName}</td><td>{won(y.amount)}</td><td><BpPill st={y.status} /></td><td>{fmtTime(y.createdAt)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="rf-fine rf-mt8">결제·이용권 이력은 수정되지 않고 상태 변경이 순서대로 추가 기록돼요 (append-only).</p>
    </div>
  );
}
