'use client';
/** 내 쿠폰 — 데모 v3.0 hce. 코드는 '코드 보기' 때만 서버에서 받아 보여줌 */
import { Ticket } from 'lucide-react';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { useRequireLogin } from '@/lib/use-login';
import { ButtonLink, dotDate, Empty, P, PageHead, Tag, type TagTone } from '@/components/demo-ui';
import { ErrorBox, Spinner } from '@/components/ui';

interface Order { id: string; status: 'PENDING' | 'ISSUED' | 'FAILED' | 'CANCELLED'; price: number; createdAt: string; product: { brand: string; name: string }; couponLast4: string | null; couponExpires: string | null; isTestCoupon: boolean; failReason: string | null; cancelReason: string | null; couponCode?: string }
const ST: Record<Order['status'], [string, TagTone]> = { PENDING: ['발급 중', 'gold'], ISSUED: ['사용 가능', 'clear'], FAILED: ['발급 실패 · 포인트 복구', 'risk'], CANCELLED: ['취소 · 포인트 복구', 'mute'] };

export default function Coupons() {
  const { ready } = useRequireLogin('/mall/coupons');
  const { data, error, loading, reload } = useApi<Order[]>(ready ? '/me/mall/orders' : null);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const reveal = async (id: string) => { const o = await api<Order>(`/me/mall/orders/${id}`); if (o.couponCode) setCodes((c) => ({ ...c, [id]: o.couponCode! })); };
  return (
    <div className="mx-auto max-w-2xl">
      <PageHead title="내 쿠폰" back={{ href: '/mall', label: '포인트몰' }} />
      {!ready || loading ? <Spinner /> : error ? <ErrorBox message={error.message} onRetry={reload} /> : data!.length === 0 ? (
        <Empty icon={<Ticket size={36} />} title="아직 교환한 쿠폰이 없어요" desc="포인트몰에서 보유 포인트로 교환할 수 있어요." action={<ButtonLink href="/mall">포인트몰 가기</ButtonLink>} />
      ) : (
        <ul className="space-y-3">
          {data!.map((o) => (
            <li key={o.id} className="relative overflow-hidden rounded-2xl bg-surface p-5">
              <span className="absolute right-4 top-4 flex flex-col items-end gap-1">
                <Tag tone={ST[o.status][1]}>{ST[o.status][0]}</Tag>
                {o.isTestCoupon && <span className="rounded-md border border-dashed border-gold px-2 py-0.5 text-xs font-semibold text-gold">테스트 쿠폰 · 실제 사용 불가</span>}
              </span>
              <div className="text-sm text-ink-soft">{o.product.brand}</div>
              <div className="mt-1 pr-36 font-bold">{o.product.name}</div>
              {o.status === 'ISSUED' && (
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <span className="num text-lg font-extrabold tracking-wider">{codes[o.id] ?? `••••-${o.couponLast4 ?? '????'}`}</span>
                  {!codes[o.id] && <button type="button" className="text-sm font-semibold text-cobalt" onClick={() => reveal(o.id)}>코드 보기</button>}
                </div>
              )}
              {(o.failReason || o.cancelReason) && <p className="mt-2 text-xs text-ink-mute">{o.failReason ?? o.cancelReason}</p>}
              <div className="mt-1 text-xs text-ink-mute">{dotDate(o.createdAt)} 교환 · {P(o.price)}{o.couponExpires ? ` · ${dotDate(o.couponExpires)}까지` : ''}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
