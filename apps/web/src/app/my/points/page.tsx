'use client';
/** 포인트 내역 — 데모 v3.0 $ce 구성 (보유 포인트 카드 · 적립/사용 누계 · 원장 목록). 잔액은 서버 원장 기준 */
import { useState } from 'react';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { useRequireLogin } from '@/lib/use-login';
import { ErrorBox, Spinner } from '@/components/ui';
import { Button, cx, dateLabel, dotDate, Num, PageHead } from '@/components/demo-ui';

interface Entry { id: string; type: string; amount: number; balanceAfter: number; reason: string; createdAt: string; expiresAt: string | null }
interface Page { items: Entry[]; nextCursor: string | null }

export default function Points() {
  const { ready } = useRequireLogin('/my/points');
  const sum = useApi<{ balance: number; earned: number; used: number }>(ready ? '/me/points' : null);
  const first = useApi<Page>(ready ? '/me/points/history' : null);
  const soon = useApi<{ total: number; lots: { remaining: number; expiresAt: string }[] }>(ready ? '/me/points/expiring' : null);
  const [more, setMore] = useState<Entry[]>([]); const [cursor, setCursor] = useState<string | null | undefined>(undefined); const [busy, setBusy] = useState(false);
  if (!ready) return <Spinner />;
  const next = cursor === undefined ? first.data?.nextCursor : cursor;
  const loadMore = async () => {
    if (!next) return;
    setBusy(true);
    try { const p = await api<Page>(`/me/points/history?cursor=${encodeURIComponent(next)}`); setMore((m) => [...m, ...p.items]); setCursor(p.nextCursor); } finally { setBusy(false); }
  };
  const items = [...(first.data?.items ?? []), ...more];
  return (
    <div className="mx-auto max-w-2xl">
      <PageHead title="포인트 내역" back={{ href: '/my', label: 'MY' }} />
      <section className="rounded-3xl bg-night p-6 text-white">
        <div className="text-sm text-white/60">보유 포인트 (원장 합계)</div>
        <Num value={sum.data ? sum.data.balance.toLocaleString('ko-KR') : '–'} unit="P" className="mt-1 block text-5xl text-gold" />
        <div className="mt-4 flex gap-6 text-sm text-white/70">
          <span>적립 {(sum.data?.earned ?? 0).toLocaleString('ko-KR')}P</span>
          <span>사용 {(sum.data?.used ?? 0).toLocaleString('ko-KR')}P</span>
        </div>
      </section>
      {!!soon.data?.total && <p role="status" className="mt-3 rounded-2xl bg-gold-tint p-3 text-sm text-gold">30일 안에 {soon.data.total.toLocaleString('ko-KR')}P가 만료돼요. (가장 빠른 만료일 {dateLabel(soon.data.lots[0].expiresAt)})</p>}
      {first.loading ? <Spinner /> : first.error ? <ErrorBox message={first.error.message} onRetry={first.reload} /> : items.length === 0 ? (
        <p className="mt-4 rounded-3xl bg-surface p-8 text-center text-sm text-ink-soft">아직 포인트 내역이 없어요.</p>
      ) : (
        <ul className="mt-4 divide-y divide-ink-line rounded-3xl bg-surface px-5">
          {items.map((e) => (
            <li key={e.id} className="flex items-center gap-4 py-4">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">{e.reason}</div>
                <div className="text-xs text-ink-mute">{dotDate(e.createdAt)}{e.amount > 0 && e.expiresAt ? ` · ${dotDate(e.expiresAt)} 만료` : ''}</div>
              </div>
              <span className={cx('num shrink-0 font-extrabold', e.amount > 0 ? 'text-cobalt' : 'text-ink-soft')}>{e.amount > 0 ? '+' : ''}{e.amount.toLocaleString('ko-KR')}P</span>
            </li>
          ))}
        </ul>
      )}
      {next && <div className="mt-3 text-center"><Button variant="outline" size="sm" disabled={busy} onClick={loadMore}>{busy ? '불러오는 중…' : '더 보기'}</Button></div>}
      <p className="mt-3 text-center text-xs text-ink-mute">테스트용 가상 포인트예요 · 실제 현금·재산상 가치가 없어요. 잔액은 직접 수정되지 않고 모든 거래 기록의 합계로 계산돼요. 적립 포인트는 유효기간이 지나면 먼저 적립된 것부터 만료돼요.</p>
    </div>
  );
}
