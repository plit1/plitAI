'use client';
/** 포인트몰 — 데모 v3.0 Ece. 상품·잔액·교환은 서버 값만, 시범 운영 중엔 테스트 쿠폰 */
import { Gift, Ticket } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { Button, ButtonLink, Chip, cx, Num, P, PageHead, Tag } from '@/components/demo-ui';
import { Modal } from '@/components/modal';
import { ErrorBox, Spinner } from '@/components/ui';

interface Product { id: string; category: string; brand: string; name: string; price: number; soldOut: boolean; isDemo: boolean; testCoupon: boolean }
interface Order { id: string; status: string; couponCode?: string; isTestCoupon: boolean }
const TILE: Record<string, string> = { cvs: 'bg-cobalt-tint text-cobalt', cafe: 'bg-gold-tint text-gold', life: 'bg-plit-blue-100 text-plit-blue-800', book: 'bg-clear-tint text-clear-deep' };

export default function Mall() {
  const { me, reload: reloadMe, whenReady } = useAuth(); const router = useRouter();
  const [cat, setCat] = useState('');
  const { data, error, loading, reload } = useApi<{ categories: { id: string; label: string }[]; items: Product[]; notice: string }>(`/mall/products${cat ? `?category=${cat}` : ''}`);
  const coupons = useApi<{ status: string }[]>(me ? '/me/mall/orders' : null);
  const [pick, setPick] = useState<{ p: Product; key: string } | null>(null);
  const [result, setResult] = useState<Order | null>(null); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const balance = me?.points ?? 0;
  const couponCount = (coupons.data ?? []).filter((o) => o.status === 'ISSUED').length;
  const open = async (p: Product) => { if (!(me ?? (await whenReady()))) return router.push('/login?next=/mall'); setPick({ p, key: `mall_${crypto.randomUUID().replace(/-/g, '')}` }); setResult(null); setErr(null); };
  const exchange = async () => {
    if (!pick) return; setBusy(true); setErr(null);
    try { setResult(await api<Order>('/mall/exchange', { method: 'POST', json: { productId: pick.p.id, idempotencyKey: pick.key } })); await reloadMe(); reload(); coupons.reload(); }
    catch (e) { setErr(e instanceof ApiError ? e.message : '잠시 후 다시 시도해주세요.'); await reloadMe(); } finally { setBusy(false); }
  };
  const enough = pick ? balance >= pick.p.price : false;
  return (
    <div>
      <PageHead title="포인트몰" desc="합격 보상으로 받은 포인트를 교환해요."
        right={<ButtonLink href="/mall/coupons" variant="outline"><Ticket size={16} aria-hidden /> 내 쿠폰{me ? ` ${couponCount}` : ''}</ButtonLink>} />
      <section className="mb-6 flex flex-wrap items-end justify-between gap-4 rounded-3xl bg-night p-6 text-white">
        <div>
          <div className="text-sm text-white/60">보유 포인트</div>
          {me ? <Num value={balance.toLocaleString('ko-KR')} unit="P" className="mt-1 block text-5xl text-gold" /> : <p className="mt-2 text-sm text-white/80">로그인하면 보유 포인트를 확인할 수 있어요.</p>}
        </div>
        <ButtonLink href={me ? '/my/points' : '/login?next=/mall'} variant="outline" className="!border-white/20 !bg-transparent !text-white">{me ? '포인트 내역' : '로그인'}</ButtonLink>
      </section>
      {data && <p role="note" className="mb-4 rounded-xl border border-dashed border-gold px-4 py-2 text-sm font-semibold text-gold">{data.notice}</p>}
      {data && (
        <div className="scroll-x mb-5 flex gap-2" role="group" aria-label="상품 카테고리">
          <Chip active={!cat} onClick={() => setCat('')}>전체</Chip>
          {data.categories.map((c) => <Chip key={c.id} active={cat === c.id} onClick={() => setCat(c.id)}>{c.label}</Chip>)}
        </div>
      )}
      {loading ? <Spinner /> : error ? <ErrorBox message={error.message} onRetry={reload} /> : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {data!.items.map((p) => {
            const ok = !me || balance >= p.price;
            return (
              <article key={p.id} className="flex flex-col rounded-2xl bg-surface p-4" data-testid="product">
                <div className={cx('relative flex aspect-[4/3] items-center justify-center rounded-xl text-center text-sm font-bold', TILE[p.category] ?? 'bg-paper text-ink-soft')}>
                  <span><Gift size={22} className="mx-auto mb-1" aria-hidden />{p.brand}</span>
                  {(p.soldOut || p.testCoupon) && <span className="absolute left-2 top-2 flex gap-1">{p.soldOut && <Tag tone="risk">품절</Tag>}{p.testCoupon && <Tag tone="mute">테스트 쿠폰</Tag>}</span>}
                </div>
                <h2 className="mt-3 text-sm font-semibold leading-snug">{p.name}</h2>
                <div className="num mt-1 text-lg font-extrabold">{P(p.price)}</div>
                <Button size="sm" variant={ok && !p.soldOut ? 'primary' : 'outline'} className="mt-auto w-full" disabled={p.soldOut} onClick={() => open(p)}>
                  {p.soldOut ? '품절' : ok ? '교환하기' : `${(p.price - balance).toLocaleString('ko-KR')}P 부족`}
                </Button>
              </article>
            );
          })}
        </div>
      )}
      <Modal open={!!pick} onClose={() => setPick(null)} title={result ? '교환 완료' : '포인트 교환'}>
        {pick && (result?.status === 'ISSUED' ? (
          <div className="text-center">
            <div className="rounded-2xl border-2 border-dashed border-ink-line p-5">
              <div className="text-sm text-ink-soft">{pick.p.brand}</div>
              <div className="mt-1 font-bold">{pick.p.name}</div>
              <div className="num mt-3 text-xl font-extrabold tracking-wider" data-testid="coupon-code">{result.couponCode}</div>
              {result.isTestCoupon && <div className="mt-2 text-xs font-semibold text-gold">테스트 쿠폰 · 실제 사용 불가</div>}
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => setPick(null)}>닫기</Button>
              <ButtonLink href="/mall/coupons">내 쿠폰 보기</ButtonLink>
            </div>
          </div>
        ) : result ? (
          <p className="rf-msg">교환 요청을 받았어요. 쿠폰 발급이 끝나면 내 쿠폰에서 확인할 수 있어요.</p>
        ) : (
          <div>
            <div className="font-semibold">{pick.p.brand} · {pick.p.name}</div>
            <dl className="mt-4 space-y-2 rounded-2xl bg-paper p-4 text-sm">
              <div className="flex justify-between"><dt className="text-ink-soft">현재 잔액</dt><dd className="num font-bold">{P(balance)}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-soft">필요 포인트</dt><dd className="num font-bold">−{P(pick.p.price)}</dd></div>
              <div className="flex justify-between border-t border-ink-line pt-2"><dt className="font-semibold">교환 후 잔액</dt><dd className={cx('num text-lg font-extrabold', !enough && 'text-risk')}>{enough ? P(balance - pick.p.price) : '부족'}</dd></div>
            </dl>
            {!enough && <p className="mt-3 text-sm font-semibold text-risk">{(pick.p.price - balance).toLocaleString('ko-KR')}P가 부족해요. 챌린지 합격 승인 시 포인트가 지급돼요.</p>}
            {err && <p role="alert" className="mt-3 text-sm font-semibold text-risk">{err}</p>}
            <Button size="lg" className="mt-5 w-full" disabled={!enough || busy} onClick={exchange}>{enough ? `${P(pick.p.price)} 교환하기` : '포인트가 부족해요'}</Button>
            <p className="mt-2 text-center text-xs text-ink-mute">{pick.p.testCoupon ? '교환 즉시 테스트 쿠폰이 발급되며 실제로 사용할 수 없어요.' : '교환한 쿠폰은 공급사 정책에 따라 사용할 수 있어요.'}</p>
          </div>
        ))}
      </Modal>
    </div>
  );
}
