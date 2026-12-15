'use client';
/** 알림센터 — 데모 v3.0 공통 디자인(PageHead·surface 카드·rf-noti 줄). 데모에는 별도 화면이 없어 OrNotifications 모양을 씀 */
import { Bell, ChevronRight } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { notifyUnreadChanged } from '@/lib/notify';
import { useApi } from '@/lib/use-api';
import { useRequireLogin } from '@/lib/use-login';
import { ago } from '@/components/community';
import { Button, cx, Empty, PageHead } from '@/components/demo-ui';
import { ErrorBox, Spinner } from '@/components/ui';

interface N { id: string; type: string; title: string; body: string; link: string | null; readAt: string | null; createdAt: string }

export default function Notifications() {
  const { ready } = useRequireLogin('/notifications'); const router = useRouter();
  const { data, error, loading, reload, setData } = useApi<{ items: N[]; unread: number }>(ready ? '/me/notifications' : null);
  const open = async (n: N) => {
    if (!n.readAt) { await api(`/me/notifications/${n.id}/read`, { method: 'PUT' }); notifyUnreadChanged(); }
    if (n.link) router.push(n.link); else reload();
  };
  const readAll = async () => { await api('/me/notifications/read-all', { method: 'POST' }); notifyUnreadChanged(); setData(data && { ...data, unread: 0, items: data.items.map((i) => ({ ...i, readAt: i.readAt ?? new Date().toISOString() })) }); };
  return (
    <div className="mx-auto max-w-2xl">
      <PageHead title="알림" desc={data && data.unread > 0 ? `읽지 않은 알림 ${data.unread}개` : '챌린지·보상·오픈런 소식을 모아 보여드려요.'}
        right={data && data.unread > 0 ? <Button variant="outline" size="sm" onClick={readAll}>모두 읽음</Button> : undefined} />
      {!ready || loading ? <Spinner /> : error ? <ErrorBox message={error.message} onRetry={reload} /> : data!.items.length === 0 ? (
        <Empty icon={<Bell size={36} />} title="새 알림이 없어요" desc="챌린지 진행·보상·오픈런 소식이 생기면 여기에 모여요." />
      ) : (
        <ul className="space-y-2">
          {data!.items.map((n) => (
            <li key={n.id}>
              <button type="button" onClick={() => open(n)} data-testid="notification"
                className={cx('flex w-full items-start gap-3 rounded-2xl bg-surface p-4 text-left hover:ring-2 hover:ring-ink-line', !n.readAt && 'ring-1 ring-cobalt/30')}>
                <span className={cx('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full', n.readAt ? 'bg-ink/5 text-ink-mute' : 'bg-cobalt-tint text-cobalt')}><Bell size={18} aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 font-bold">{!n.readAt && <span className="h-2 w-2 shrink-0 rounded-full bg-cobalt" aria-label="읽지 않음" />}<span className={cx(n.readAt && 'text-ink-soft')}>{n.title}</span></span>
                  <span className="mt-0.5 block text-sm text-ink-soft">{n.body}</span>
                  <span className="mt-1 block text-xs text-ink-mute">{ago(n.createdAt)}</span>
                </span>
                {n.link && <ChevronRight size={18} className="mt-2 shrink-0 text-ink-mute" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-ink-mute">알림은 PLIT 안에서만 보여드려요. 이메일·푸시 알림은 준비 중이에요.</p>
    </div>
  );
}
