'use client';
/**
 * 전역 스터디룸 채팅 위젯 — 데모 v3.0 SgcGlobalStudyChatWidget.
 * 넓은 PC(1280px 이상) 오른쪽 사이드바 · 일반 PC 떠 있는 창 · 모바일 아래 시트.
 * 참여 중인(취소 안 된) 회차 방만 보여주고, 메시지는 서버 실시간 연결(study-room 소켓)로만 주고받는다.
 * 위젯 화면 상태(선택 방·열림·읽은 시점)만 이 브라우저에 저장한다. 데모의 시연 메시지 버튼은 넣지 않는다.
 */
import { ArrowDown, ChevronRight, ExternalLink, Lock, MessageCircle, Minus, Send, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { io, Socket } from 'socket.io-client';
import { currentToken, refresh, wsOrigin } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { ago, ReportModal } from './community';
import { cx } from './demo-ui';

interface Msg { id: string; roomId: string; authorId: string; author: string; kind?: string; body: string; createdAt: string }
interface Enr { id: string; status: string; offering: { id: string; certName: string; round: string } }
interface RoomInfo { id: string; name: string; round: string; canWrite: boolean; state: string }
type Ack = { ok: true; data?: any } | { ok: false; code: string; message: string };
type Mode = 'SIDEBAR' | 'FLOATING' | 'MOBILE';
const MAX = 300, PAGE = 40, KEY = 'plit-study-chat-ui';
const FILTER_CODES = ['BANNED', 'URL', 'CONTACT', 'INTERNAL_ROUTE', 'REPEAT', 'CHAT_FILTERED'];

/* 위젯 UI 상태 (localStorage — 실패해도 동작) */
interface Ui { selectedRoom: string | null; floatOpen: boolean; sidebarOpen: boolean; lastRead: Record<string, string> }
const store = (() => {
  let st: Ui = { selectedRoom: null, floatOpen: false, sidebarOpen: true, lastRead: {} };
  let loaded = false;
  const subs = new Set<() => void>();
  const load = () => {
    if (loaded || typeof window === 'undefined') return; loaded = true;
    try { const p = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (p && typeof p === 'object') st = { ...st, ...p }; } catch { /* 무시 */ }
  };
  return {
    get: () => { load(); return st; },
    set: (p: Partial<Ui> | ((s: Ui) => Partial<Ui>)) => {
      load(); st = { ...st, ...(typeof p === 'function' ? p(st) : p) };
      try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* 무시 */ }
      subs.forEach((f) => f());
    },
    sub: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
  };
})();
const SERVER_UI: Ui = { selectedRoom: null, floatOpen: false, sidebarOpen: true, lastRead: {} };
const useUi = () => useSyncExternalStore(store.sub, store.get, () => SERVER_UI);

function useMedia(q: string) {
  const [m, setM] = useState(false);
  useEffect(() => { const mq = window.matchMedia(q); const on = () => setM(mq.matches); on(); mq.addEventListener('change', on); return () => mq.removeEventListener('change', on); }, [q]);
  return m;
}
const cap = (n: number) => (n > 99 ? '99+' : String(n));

export function StudyChatWidget() {
  const { me } = useAuth();
  const path = usePathname();
  const blocked = !me || me.passwordChangeRequired || path.startsWith('/admin');
  const enrs = useApi<Enr[]>(blocked ? null : '/me/enrollments');
  const rooms = useMemo(() => {
    const out: Enr[] = [];
    for (const e of enrs.data ?? []) if (e.status !== 'CANCELLED' && !out.some((x) => x.offering.id === e.offering.id)) out.push(e);
    return out;
  }, [enrs.data]);
  // 참여 목록이 바뀔 수 있는 화면 이동 때 다시 불러온다 (참여 직후 방 추가)
  const reload = enrs.reload; const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } if (!blocked) reload(); }, [path, blocked, reload]);
  if (blocked || !rooms.length) return null;
  return <Widget rooms={rooms} meId={me!.id} path={path} />;
}

function Widget({ rooms, meId, path }: { rooms: Enr[]; meId: string; path: string }) {
  const ui = useUi();
  const wide = useMedia('(min-width: 1280px)'), mobile = useMedia('(max-width: 767px)');
  const mode: Mode = wide ? 'SIDEBAR' : mobile ? 'MOBILE' : 'FLOATING';
  const open = mode === 'SIDEBAR' ? ui.sidebarOpen : ui.floatOpen;
  const ids = useMemo(() => rooms.map((r) => r.offering.id), [rooms]);
  const roomId = ui.selectedRoom && ids.includes(ui.selectedRoom) ? ui.selectedRoom : ids[0];
  const onRoomPage = path.startsWith('/study-room/');
  const onCritical = /^\/challenges\/[^/]+\/join/.test(path) || path.startsWith('/verify/') || path.startsWith('/checkout/');
  const hidden = onRoomPage || (mode !== 'SIDEBAR' && onCritical);

  /* 소켓: 참여 중인 방 모두 입장 → 방별 메시지·상태 */
  const [msgs, setMsgs] = useState<Record<string, Msg[]>>({});
  const [info, setInfo] = useState<Record<string, RoomInfo | { error: string }>>({});
  const [live, setLive] = useState(false);
  const sock = useRef<Socket | null>(null);
  const key = ids.join(',');
  useEffect(() => {
    let s: Socket | null = null; let dead = false;
    (async () => {
      if (!currentToken()) await refresh();
      if (dead) return;
      s = io(`${wsOrigin()}/study-room`, { auth: { token: currentToken() }, transports: ['websocket'] });
      sock.current = s;
      s.on('connect', () => {
        setLive(true);
        for (const r of rooms) s!.emit('join', { roomId: r.offering.id }, (a: Ack) => {
          if (!a.ok) { setInfo((p) => ({ ...p, [r.offering.id]: { error: a.message } })); return; }
          const sm = a.data.summary;
          setInfo((p) => ({ ...p, [r.offering.id]: { id: r.offering.id, name: sm.certName, round: sm.round, canWrite: sm.canWrite, state: sm.state } }));
          setMsgs((p) => ({ ...p, [r.offering.id]: a.data.messages.map((m: Msg) => ({ ...m, roomId: r.offering.id })) }));
        });
      });
      s.on('disconnect', () => setLive(false));
      s.on('connect_error', async () => { setLive(false); if (await refresh()) { s!.auth = { token: currentToken() }; } });
      s.on('message', (m: Msg) => setMsgs((p) => { const l = p[m.roomId] ?? []; return l.some((x) => x.id === m.id) ? p : { ...p, [m.roomId]: [...l, m] }; }));
    })();
    return () => { dead = true; s?.close(); sock.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  /* 처음 보는 방은 지금 시점부터 안 읽음 집계 */
  useEffect(() => {
    const lr = store.get().lastRead, now = new Date().toISOString(); let ch = false; const n = { ...lr };
    for (const id of ids) if (!n[id]) { n[id] = now; ch = true; }
    if (ch) store.set({ lastRead: n });
  }, [key, ids]);

  /* 대시보드·CLEAR 관리·챌린지 상세에서는 그 회차 방을 자동 선택 */
  useEffect(() => {
    let r: string | null = null;
    const m = path.match(/^\/(?:dashboard|clear-management|verify)\/([^/]+)/);
    if (m) r = rooms.find((e) => e.id === m[1])?.offering.id ?? null;
    else { const c = path.match(/^\/(?:challenges|study-room)\/([^/]+)/); if (c && ids.includes(c[1])) r = c[1]; }
    if (r && r !== store.get().selectedRoom) store.set({ selectedRoom: r });
  }, [path, rooms, ids]);

  const unread = useMemo(() => {
    const o: Record<string, number> = {};
    for (const id of ids) {
      const lr = ui.lastRead[id] ?? '';
      o[id] = (msgs[id] ?? []).filter((m) => m.kind !== 'share' && m.authorId !== meId && lr && m.createdAt > lr).length;
    }
    return o;
  }, [ids, msgs, ui.lastRead, meId]);
  const total = ids.reduce((a, id) => a + (unread[id] ?? 0), 0);

  /* 전용 스터디룸 화면을 보고 있으면 그 방은 읽음 처리 */
  const roomPageId = onRoomPage ? decodeURIComponent(path.split('/')[2] ?? '') : null;
  useEffect(() => {
    if (!roomPageId || !ids.includes(roomPageId)) return;
    const l = (msgs[roomPageId] ?? []).at(-1)?.createdAt;
    if (l && l > (store.get().lastRead[roomPageId] ?? '')) store.set((s) => ({ lastRead: { ...s.lastRead, [roomPageId]: l } }));
  }, [roomPageId, msgs, ids]);

  const setOpen = useCallback((v: boolean) => store.set(mode === 'SIDEBAR' ? { sidebarOpen: v } : { floatOpen: v }), [mode]);
  const minimize = useCallback(() => { setOpen(false); setTimeout(() => (document.querySelector('[data-sgc-fab-btn]') as HTMLElement | null)?.focus(), 30); }, [setOpen]);

  /* 사이드바가 열리면 본문을 왼쪽으로, 떠 있는 버튼이 있으면 본문 아래 여백 */
  useLayoutEffect(() => {
    const el = document.documentElement;
    if (!hidden && mode === 'SIDEBAR' && open) el.setAttribute('data-sgc', 'sidebar'); else el.removeAttribute('data-sgc');
    if (!hidden && !open) el.setAttribute('data-sgc-fab', ''); else el.removeAttribute('data-sgc-fab');
  }, [hidden, mode, open]);
  useEffect(() => () => { document.documentElement.removeAttribute('data-sgc'); document.documentElement.removeAttribute('data-sgc-fab'); }, []);

  /* Esc 로 닫기 (다른 모달이 열려 있으면 그쪽 우선) */
  useEffect(() => {
    if (hidden || !open) return;
    const on = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if ([...document.querySelectorAll('[aria-modal="true"]')].some((d) => !d.hasAttribute('data-sgc-sheet'))) return;
      const a = document.activeElement;
      if (mode === 'SIDEBAR' && !a?.closest('[data-sgc-root]')) return;
      minimize();
    };
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on);
  }, [hidden, open, mode, minimize]);

  /* 모바일 시트: 배경 스크롤 잠금 */
  useEffect(() => {
    if (hidden || mode !== 'MOBILE' || !open) return;
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [hidden, mode, open]);

  if (hidden || !roomId) return null;
  const enr = rooms.find((r) => r.offering.id === roomId)!;
  const panel = (
    <Panel key={roomId} roomId={roomId} enr={enr} rooms={rooms} info={info[roomId]} msgs={msgs[roomId] ?? []} setMsgs={setMsgs}
      unread={unread} live={live} sock={sock} meId={meId} mode={mode} onMinimize={minimize} />
  );
  const fabBottom = mode === 'MOBILE' ? 'calc(76px + env(safe-area-inset-bottom, 0px))' : '24px';
  return (
    <div data-sgc-root="" className="sgc-root">
      {!open && (
        <button type="button" data-sgc-fab-btn="" className="sgc-fab" style={{ bottom: fabBottom }} onClick={() => setOpen(true)} aria-haspopup="dialog"
          aria-label={`스터디룸 채팅 열기${total ? ` · 안 읽은 메시지 ${cap(total)}개` : ''}`}>
          <MessageCircle size={22} aria-hidden />
          <span className="sgc-fab-label">스터디룸 채팅</span>
          {total > 0 && <span className="sgc-badge" aria-hidden="true">{cap(total)}</span>}
        </button>
      )}
      {open && (mode === 'SIDEBAR'
        ? <aside className="sgc-side" aria-label="스터디룸 채팅 사이드바">{panel}</aside>
        : mode === 'FLOATING'
          ? <section className="sgc-float" role="dialog" aria-modal="false" aria-label="스터디룸 채팅" style={{ bottom: fabBottom, height: 'min(560px, calc(100vh - 120px))' }}>{panel}</section>
          : <>
            <div className="sgc-backdrop" onClick={minimize} aria-hidden="true" />
            <section className="sgc-sheet" role="dialog" aria-modal="true" data-sgc-sheet="" aria-label="스터디룸 채팅"><div className="sgc-grab" aria-hidden="true" />{panel}</section>
          </>)}
    </div>
  );
}

function Panel({ roomId, enr, rooms, info, msgs, setMsgs, unread, live, sock, meId, mode, onMinimize }: {
  roomId: string; enr: Enr; rooms: Enr[]; info: RoomInfo | { error: string } | undefined; msgs: Msg[];
  setMsgs: React.Dispatch<React.SetStateAction<Record<string, Msg[]>>>; unread: Record<string, number>; live: boolean;
  sock: React.MutableRefObject<Socket | null>; meId: string; mode: Mode; onMinimize: () => void;
}) {
  const [text, setText] = useState(''); const [err, setErr] = useState<{ code: string; message: string } | null>(null);
  const [rep, setRep] = useState<{ type: 'CHAT'; id: string } | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [atBottom, setAtBottom] = useState(true); const [newCount, setNewCount] = useState(0);
  const box = useRef<HTMLDivElement>(null); const atBottomRef = useRef(true); const prevLen = useRef(msgs.length); const justSent = useRef(false); const restoreH = useRef<number | null>(null);
  const shown = msgs.slice(-limit), hasMore = msgs.length > shown.length;
  const name = info && 'name' in info ? info.name : enr.offering.certName, round = info && 'round' in info ? info.round : enr.offering.round;
  const failed = info && 'error' in info ? info.error : null;
  const ready = info && 'name' in info;
  const readOnly = ready && !(info as RoomInfo).canWrite;
  const otherUnread = rooms.filter((r) => r.offering.id !== roomId).reduce((a, r) => a + (unread[r.offering.id] ?? 0), 0);
  const latestAt = msgs.at(-1)?.createdAt ?? '';

  const onScroll = () => {
    const b = box.current; if (!b) return;
    const ab = b.scrollHeight - b.scrollTop - b.clientHeight < 48;
    atBottomRef.current = ab; setAtBottom(ab); if (ab) setNewCount(0);
  };
  useLayoutEffect(() => { const b = box.current; if (b) b.scrollTop = b.scrollHeight; }, [ready]);
  useLayoutEffect(() => {
    const b = box.current; if (!b) return;
    if (restoreH.current != null) { b.scrollTop += b.scrollHeight - restoreH.current; restoreH.current = null; return; }
    const d = msgs.length - prevLen.current; prevLen.current = msgs.length;
    if (d <= 0) return;
    if (atBottomRef.current || justSent.current) { b.scrollTop = b.scrollHeight; justSent.current = false; } else setNewCount((c) => c + d);
  }, [msgs.length, shown.length]);
  /* 읽음 처리: 창이 열려 있고 맨 아래까지 본 경우만 */
  useEffect(() => {
    if (!atBottom || !latestAt || document.visibilityState === 'hidden') return;
    if (latestAt > (store.get().lastRead[roomId] ?? '')) store.set((s) => ({ lastRead: { ...s.lastRead, [roomId]: latestAt } }));
  }, [atBottom, latestAt, roomId]);

  const toBottom = () => { const b = box.current; if (b) { b.scrollTop = b.scrollHeight; atBottomRef.current = true; setAtBottom(true); setNewCount(0); } };
  const submit = () => {
    if (!text.trim() || !live || readOnly) return; setErr(null);
    sock.current?.emit('send', { roomId, body: text }, (r: Ack) => {
      if (r.ok) { justSent.current = true; setText(''); } else setErr({ code: r.code, message: r.message });
    });
  };

  return (
    <div className="sgc-shell">
      <div className="sgc-head">
        <div className="sgc-head-row">
          <div className="sgc-title">
            <span className="sgc-title-name">{name} 스터디룸</span>
            <span className="sgc-title-sub">{round} · 플릿런·플릿 부스터 패스 공용방</span>
          </div>
          <Link href={`/study-room/${roomId}`} prefetch={false} className="sgc-icon-btn" aria-label="전용 스터디룸 화면으로 이동" title="전용 스터디룸으로 이동"><ExternalLink size={18} aria-hidden /></Link>
          <button type="button" className="sgc-icon-btn" onClick={onMinimize} aria-label={mode === 'SIDEBAR' ? '채팅 사이드바 접기' : '채팅 최소화'} title={mode === 'SIDEBAR' ? '사이드바 접기' : '최소화'}>
            {mode === 'SIDEBAR' ? <ChevronRight size={18} aria-hidden /> : mode === 'MOBILE' ? <X size={18} aria-hidden /> : <Minus size={18} aria-hidden />}
          </button>
        </div>
        {rooms.length > 1 && (
          <div className="sgc-switch">
            <label htmlFor="sgc-room-select" className="sgc-sr">참여 중인 스터디룸 선택</label>
            <select id="sgc-room-select" className="sgc-select" value={roomId} onChange={(e) => store.set({ selectedRoom: e.target.value })}>
              {rooms.map((r) => { const n = unread[r.offering.id] ?? 0; return <option key={r.offering.id} value={r.offering.id}>{`${r.offering.certName} · ${r.offering.round}${n ? ` · 안 읽음 ${cap(n)}` : ''}`}</option>; })}
            </select>
            {otherUnread > 0 && <span className="sgc-pill">다른 방 {cap(otherUnread)}</span>}
          </div>
        )}
      </div>
      <div className="sgc-body">
        <div ref={box} onScroll={onScroll} className="sgc-list" role="log" aria-live="polite" aria-label={`${name} 스터디룸 메시지`} tabIndex={0}>
          {failed ? (
            <div className="sgc-lock">
              <span className="sgc-lock-ic"><Lock size={20} aria-hidden /></span>
              <p className="sgc-lock-t">스터디룸에 들어갈 수 없어요</p>
              <p className="sgc-lock-d">{failed}</p>
              <Link href={`/study-room/${roomId}`} prefetch={false} className="sgc-link">스터디룸 화면에서 확인</Link>
            </div>
          ) : !ready ? (
            <p className="m-auto text-sm text-ink-mute">{live ? '스터디룸 입장 중…' : '연결 중…'}</p>
          ) : (
            <>
              {hasMore && <button type="button" className="sgc-more" onClick={() => { if (box.current) restoreH.current = box.current.scrollHeight; setLimit((l) => l + PAGE); }}>이전 메시지 더 보기</button>}
              {msgs.length === 0 && (
                <div className="sgc-onb">
                  <b>함께 공부하는 사람들에게 인사해 보세요 👋</b>
                  <p>{name} {round} 참여자 공용방이에요. 플릿런·플릿 부스터 패스 구분 없이 함께 대화해요.</p>
                  {!readOnly && <button type="button" className="min-h-[36px] self-start rounded-full bg-cobalt px-4 text-xs font-bold text-white" onClick={() => setText('안녕하세요! 이번 회차 같이 합격해요 🙌')}>인사말 넣기</button>}
                </div>
              )}
              {shown.map((m) => {
                if (m.kind === 'share') return (
                  <div key={m.id} className="flex justify-center"><div className="max-w-[90%] rounded-full bg-clear-tint px-4 py-2 text-center text-sm text-clear-deep"><b>{m.author}</b>님이 공유했어요 · {m.body}<span className="ml-1 text-xs opacity-70">{ago(m.createdAt)}</span></div></div>
                );
                const mine = m.authorId === meId;
                return (
                  <div key={m.id} className={cx('flex flex-col gap-1', mine ? 'items-end' : 'items-start')}>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs"><span className="font-semibold text-ink">{mine ? '나' : m.author}</span><span className="text-ink-mute">· {ago(m.createdAt)}</span></div>
                    <div className={cx('max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed', mine ? 'bg-cobalt text-white' : 'bg-paper text-ink')}>{m.body}</div>
                    {!mine && <button type="button" onClick={() => setRep({ type: 'CHAT', id: m.id })} className="min-h-[28px] rounded-lg px-2 text-xs font-semibold text-ink-mute hover:bg-ink/5 hover:text-ink">신고</button>}
                  </div>
                );
              })}
            </>
          )}
        </div>
        {!atBottom && newCount > 0 && <button type="button" className="sgc-newmsg" onClick={toBottom}><ArrowDown size={14} aria-hidden />새 메시지 {cap(newCount)}</button>}
      </div>
      <div className="sgc-foot">
        {readOnly && <p className="sgc-note">종료된 스터디룸이에요 · 읽기 전용</p>}
        {!live && ready && <p className="sgc-offline" role="status">연결이 끊겼어요 · 다시 연결되면 보낼 수 있어요</p>}
        <div className="sgc-compose">
          <label htmlFor="sgc-input" className="sgc-sr">스터디룸 메시지</label>
          <textarea id="sgc-input" className="sgc-input" rows={1} value={text} maxLength={MAX} disabled={!ready || !!readOnly || !live}
            placeholder={readOnly ? '읽기 전용 · 종료된 스터디룸이에요' : '메시지를 입력하세요'}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }} />
          <button type="button" className="sgc-send" onClick={submit} disabled={!ready || !!readOnly || !live || !text.trim()} aria-label="메시지 보내기"><Send size={18} aria-hidden /></button>
        </div>
        {ready && !readOnly && <div className="sgc-meta"><span>Enter 전송 · Shift+Enter 줄바꿈 · 링크·연락처·금칙어는 걸러져요</span><span className="num">{text.length} / {MAX}</span></div>}
        {err && (
          <p role="alert" className="sgc-err">{err.message}
            {FILTER_CODES.includes(err.code) && <small>정상적인 학습 질문이 막혔다면 단어를 조금 바꿔 다시 보내 주세요. 자동 필터는 오탐이 있을 수 있어요.</small>}
          </p>
        )}
      </div>
      <ReportModal target={rep} onClose={() => setRep(null)} onDone={() => { const t = rep; if (t) setMsgs((p) => ({ ...p, [roomId]: (p[roomId] ?? []).filter((x) => x.id !== t.id) })); }} />
    </div>
  );
}
