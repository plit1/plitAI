'use client';
/** 회차 스터디룸 — 데모 v3.0 SrStudyRoomPage. 참여자: 채팅·공지·게시판 / 미참여: 소개·입장 안내(SrPreview) */
import { Lock, MessageCircle, Send } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { api, ApiError, currentToken, refresh, wsOrigin } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { type Attachment, AttachBadge, AttachPicker, downloadAttachment, FileRow } from '@/components/attachments';
import { ago, catTone, CatRadios, errText, type Msg as UiMsg, type PostItem, ReportModal, ROOM_CATS, XMsg } from '@/components/community';
import { Button, ButtonLink, Chip, cx, Empty, PageHead, PlanTag, Tag } from '@/components/demo-ui';
import { Spinner } from '@/components/ui';

interface Msg { id: string; authorId: string; author: string; kind?: string; body: string; createdAt: string }
interface Summary { certName: string; round: string; state: 'ACTIVE' | 'READ_ONLY' | 'ARCHIVED'; closeAt: string | null; readOnlyUntil: string | null; participants: number; canWrite: boolean; autoShare: boolean; notice: { version: string; text: string; acknowledged: boolean } }
interface Offering { id: string; certName: string; round: string; status: string }
interface Enr { id: string; plan: string; status: string; offering: { id: string } }
type Ack = { ok: true; data?: any } | { ok: false; code: string; message: string };
const MAX = 300;

export default function StudyRoom() {
  const { id } = useParams<{ id: string }>();
  const { me, ready } = useAuth();
  const off = useApi<Offering>(`/challenges/${id}`);
  const enrs = useApi<Enr[]>(me ? '/me/enrollments' : null);
  const enr = (enrs.data ?? []).find((e) => e.offering.id === id && e.status !== 'CANCELLED');
  const staff = !!me && me.role !== 'USER';
  const canEnter = !!enr || staff;

  if (!ready || off.loading || (me && enrs.loading)) return <Spinner label="스터디룸 확인 중" />;
  if (off.error || !off.data) return <Empty title="스터디룸을 찾을 수 없어요" desc="주소가 잘못됐거나 없는 회차예요." action={<ButtonLink href="/community">커뮤니티로</ButtonLink>} />;
  const o = off.data;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHead title={`${o.certName} 스터디룸`} desc={`${o.round} · 플릿런·플릿 부스터 패스 참여자가 함께 쓰는 공용 방이에요.`}
        back={enr ? { href: `/dashboard/${enr.id}`, label: '챌린지 대시보드' } : { href: '/community', label: '커뮤니티' }} />
      <div className="-mt-2 mb-4 flex flex-wrap items-center gap-2">
        {enr ? <><Tag tone="clear">참여 중</Tag><PlanTag plan={enr.plan} /></> : <Tag tone="mute">{staff ? '운영자 열람' : '미참여 · 미리보기'}</Tag>}
        <Tag tone="mute">같은 회차 전용 · 다른 회차와 분리</Tag>
      </div>
      {!me ? <Preview o={o} login /> : canEnter ? <Room id={id} me={me} /> : <Preview o={o} />}
    </div>
  );
}

/** 데모 SrPreview — 실제 채팅 내용은 보여주지 않음 */
function Preview({ o, login }: { o: Offering; login?: boolean }) {
  const joinable = o.status === 'open';
  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-surface p-6">
        <div className="flex items-center gap-2"><MessageCircle size={18} className="text-cobalt" aria-hidden /><h2 className="font-bold">스터디룸 소개</h2></div>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">{o.certName} {o.round} 챌린지에 참여하면 플릿런·플릿 부스터 패스 구분 없이 같은 채팅방과 게시판을 이용할 수 있어요. 같은 자격증이라도 회차가 다르면 방이 분리돼요.</p>
      </section>
      <section className="flex flex-col items-center gap-3 rounded-2xl bg-surface p-8 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-night text-white"><Lock size={18} aria-hidden /></span>
        <p className="font-bold">참여자만 채팅·게시판 전체 기록을 보고 쓸 수 있어요</p>
        <p className="max-w-sm text-sm text-ink-soft">{login ? '로그인 후 참여 중인 회차라면 바로 입장할 수 있어요.' : '챌린지 참여가 완료되면 이 방에 바로 입장할 수 있어요.'}</p>
        <textarea disabled rows={1} aria-label="메시지 입력 불가" placeholder="참여자만 메시지를 보낼 수 있어요" className="w-full max-w-md resize-none rounded-xl border border-ink-line bg-paper p-3 text-[16px] text-ink-mute" />
        {login ? <ButtonLink href={`/login?next=/study-room/${o.id}`} size="lg" className="w-full max-w-md">로그인하고 입장하기</ButtonLink>
          : joinable ? <ButtonLink href={`/challenges/${o.id}`} size="lg" className="w-full max-w-md">챌린지 참여하고 입장하기</ButtonLink>
            : <Button size="lg" disabled className="w-full max-w-md">모집이 마감된 회차예요</Button>}
      </section>
    </div>
  );
}

function Room({ id, me }: { id: string; me: { id: string } }) {
  const [tab, setTab] = useState<'chat' | 'notice' | 'board' | 'settings'>('chat');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [fatal, setFatal] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const sock = useRef<Socket | null>(null);

  useEffect(() => {
    let s: Socket | null = null;
    (async () => {
      if (!currentToken()) await refresh();
      s = io(`${wsOrigin()}/study-room`, { auth: { token: currentToken() }, transports: ['websocket'] });
      sock.current = s;
      s.on('connect', () => {
        setLive(true);
        s!.emit('join', { roomId: id }, (r: Ack) => { if (!r.ok) { setFatal(r.message); return; } setSummary(r.data.summary); setMsgs(r.data.messages); });
      });
      s.on('disconnect', () => setLive(false));
      s.on('connect_error', async () => { setLive(false); if (await refresh()) { s!.auth = { token: currentToken() }; } });
      s.on('message', (m: Msg) => setMsgs((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m])));
    })();
    return () => { s?.close(); };
  }, [id]);

  if (fatal) return <p role="alert" className="rf-msg is-err">{fatal}</p>;
  if (!summary) return <Spinner label="스터디룸 입장 중" />;
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-ink-mute">
        <span className={live ? 'font-semibold text-clear-deep' : 'font-semibold text-risk'}>{live ? '실시간 연결됨' : '연결 끊김'}</span>
        <span>· 참여자 {summary.participants}명</span>
      </div>
      {summary.state !== 'ACTIVE' && (
        <p className="mb-4 rounded-xl bg-gold-tint px-4 py-3 text-sm font-semibold text-gold">
          {summary.state === 'READ_ONLY' ? `스터디룸이 종료돼 읽기 전용이에요.${summary.readOnlyUntil ? ` ${new Date(summary.readOnlyUntil).toLocaleDateString('ko-KR')} 이후 채팅은 삭제되고 게시글은 남아요.` : ''}` : '보관된 스터디룸이에요. 게시글만 볼 수 있어요.'}
        </p>
      )}
      <div className="scroll-x mb-4 flex gap-2" role="tablist" aria-label="스터디룸 메뉴">
        {([['chat', '채팅'], ['notice', '공지'], ['board', '게시판'], ['settings', '설정']] as const).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={cx('min-h-[40px] shrink-0 rounded-full px-4 text-sm font-semibold transition', tab === k ? 'bg-night text-white' : 'bg-surface text-ink-soft hover:text-ink')}>{l}</button>
        ))}
      </div>
      {tab === 'chat' && <Chat id={id} me={me} msgs={msgs} setMsgs={setMsgs} summary={summary} live={live} sock={sock} />}
      {tab === 'notice' && <Notices summary={summary} />}
      {tab === 'board' && <Board id={id} summary={summary} setSummary={setSummary} />}
      {tab === 'settings' && <RoomSettings id={id} />}
    </>
  );
}

function Chat({ id, me, msgs, setMsgs, summary, live, sock }: { id: string; me: { id: string }; msgs: Msg[]; setMsgs: React.Dispatch<React.SetStateAction<Msg[]>>; summary: Summary; live: boolean; sock: React.MutableRefObject<Socket | null> }) {
  const [text, setText] = useState(''); const [err, setErr] = useState<string | null>(null);
  const [rep, setRep] = useState<{ type: 'CHAT'; id: string } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [msgs.length]);
  const submit = () => {
    if (!text.trim()) return; setErr(null);
    sock.current?.emit('send', { roomId: id, body: text }, (r: Ack) => { if (r.ok) setText(''); else setErr(r.message); });
  };
  const block = async (m: Msg) => {
    if (!window.confirm(`${m.author}님을 차단할까요? 차단한 사람의 메시지·글이 보이지 않아요.`)) return;
    try { await api(`/me/blocks/${m.authorId}`, { method: 'PUT' }); setMsgs((p) => p.filter((x) => x.authorId !== m.authorId)); } catch (e) { setErr(errText(e)); }
  };
  const readOnly = !summary.canWrite;
  return (
    <section className="flex flex-col rounded-2xl bg-surface p-0" aria-label="채팅">
      <div ref={box} className="max-h-[56vh] min-h-[280px] space-y-3 overflow-y-auto p-4 md:p-5" aria-live="polite" aria-label="스터디룸 채팅">
        {msgs.length === 0 && <p className="text-center text-sm text-ink-mute">첫 메시지를 남겨보세요.</p>}
        {msgs.map((m) => {
          const mine = m.authorId === me.id;
          if (m.kind === 'share') return (
            <div key={m.id} className="flex justify-center"><div className="max-w-[90%] rounded-full bg-clear-tint px-4 py-2 text-center text-sm text-clear-deep"><b>{m.author}</b>님이 공유했어요 · {m.body}<span className="ml-1 text-xs opacity-70">{ago(m.createdAt)}</span></div></div>
          );
          return (
            <div key={m.id} className={cx('flex flex-col gap-1', mine ? 'items-end' : 'items-start')}>
              <div className="flex flex-wrap items-center gap-1.5 text-xs"><span className="font-semibold text-ink">{mine ? '나' : m.author}</span><span className="text-ink-mute">· {ago(m.createdAt)}</span></div>
              <div className={cx('max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed', mine ? 'bg-cobalt text-white' : 'bg-paper text-ink')}>{m.body}</div>
              {!mine && (
                <div className="flex gap-1">
                  <button type="button" onClick={() => setRep({ type: 'CHAT', id: m.id })} className="min-h-[32px] rounded-lg px-2 text-xs font-semibold text-ink-mute hover:bg-ink/5 hover:text-ink">신고</button>
                  <button type="button" onClick={() => block(m)} className="min-h-[32px] rounded-lg px-2 text-xs font-semibold text-ink-mute hover:bg-ink/5 hover:text-ink">차단</button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {readOnly ? (
        <div className="border-t border-ink-line p-4 md:p-5">
          <textarea disabled rows={1} aria-label="메시지 입력 불가" placeholder="읽기 전용 · 새 메시지를 보낼 수 없어요" className="w-full resize-none rounded-xl border border-ink-line bg-paper p-3 text-[16px] text-ink-mute" />
        </div>
      ) : (
        <div className="space-y-3 border-t border-ink-line p-4 md:p-5">
          <div className="flex items-end gap-2">
            <label htmlFor="sr-input" className="sr-only">메시지</label>
            <textarea id="sr-input" value={text} rows={2} maxLength={MAX} disabled={!live} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }}
              placeholder="메시지를 입력하세요 (Enter 전송 · Shift+Enter 줄바꿈)" className="min-h-[52px] flex-1 resize-none rounded-xl border border-ink-line bg-paper p-3 text-[16px]" />
            <Button onClick={submit} disabled={!live || !text.trim()} className="min-h-[52px]" aria-label="보내기"><Send size={18} aria-hidden /></Button>
          </div>
          <div className="flex items-center justify-between text-xs text-ink-mute"><span>링크·연락처·금칙어는 전송 전에 걸러져요</span><span className="num">{text.length} / {MAX}</span></div>
          {err && <p role="alert" className="rounded-xl bg-risk-tint px-3 py-2 text-sm font-semibold text-risk">{err}</p>}
        </div>
      )}
      <ReportModal target={rep} onClose={() => setRep(null)} onDone={() => { const t = rep; if (t) setMsgs((p) => p.filter((x) => x.id !== t.id)); }} />
    </section>
  );
}

/** 공지 — 실제 운영 규칙만 (데모의 예시 공지는 쓰지 않음) */
function Notices({ summary }: { summary: Summary }) {
  const items = [
    { pinned: true, title: '스터디룸 이용 안내', body: '같은 회차 참여자만 들어오는 방이에요. 개인 연락처·외부 링크·광고는 올릴 수 없고, 불편한 메시지는 신고·차단할 수 있어요.' },
    { pinned: false, title: '게시판 글 공개 범위', body: summary.autoShare ? summary.notice.text : '이 방의 게시글은 참여자만 볼 수 있어요. 채팅은 공유되지 않습니다.' },
    ...(summary.closeAt ? [{ pinned: false, title: '스터디룸 종료 일정', body: `${new Date(summary.closeAt).toLocaleDateString('ko-KR')}에 종료돼요. 종료 후 일정 기간 읽기 전용으로 열리고, 그 뒤 채팅은 삭제되고 게시글은 남아요.` }] : []),
  ];
  return (
    <ul className="space-y-3">
      {items.map((n) => (
        <li key={n.title} className="rounded-2xl bg-surface p-5">
          <div className="flex items-center gap-2 text-xs"><Tag tone={n.pinned ? 'dark' : 'mute'}>{n.pinned ? '고정 공지' : '공지'}</Tag><span className="text-ink-mute">PLIT 운영팀</span></div>
          <h3 className="mt-2 font-bold">{n.title}</h3>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">{n.body}</p>
        </li>
      ))}
    </ul>
  );
}

function Board({ id, summary, setSummary }: { id: string; summary: Summary; setSummary: (s: Summary) => void }) {
  const posts = useApi<{ items: PostItem[] }>(`/study-rooms/${id}/posts`);
  const [writing, setWriting] = useState(false);
  const [f, setF] = useState({ category: '질문', title: '', body: '' }); const [ack, setAck] = useState(false);
  const [files, setFiles] = useState<Attachment[]>([]); const [view, setView] = useState<'posts' | 'files'>('posts');
  const [r, setR] = useState<UiMsg>(null); const [busy, setBusy] = useState(false);
  const needAck = summary.autoShare && !summary.notice.acknowledged;
  const submit = async () => {
    setBusy(true); setR(null);
    try {
      await api(`/study-rooms/${id}/posts`, { method: 'POST', json: { ...f, ack: ack || undefined, ...(files.length ? { attachmentIds: files.map((x) => x.id) } : {}) } });
      setF({ category: '질문', title: '', body: '' }); setFiles([]); setWriting(false); posts.reload();
      if (ack) setSummary({ ...summary, notice: { ...summary.notice, acknowledged: true } });
    } catch (e) { setR({ ok: false, text: errText(e, '작성하지 못했어요.') }); } finally { setBusy(false); }
  };
  const items = posts.data?.items ?? [];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-soft">같은 회차 참여자 모두가 보는 게시판이에요.{summary.autoShare ? ' 글은 전체 커뮤니티에도 공개돼요.' : ''}</p>
        {summary.canWrite && <Button size="sm" variant={writing ? 'outline' : 'primary'} onClick={() => setWriting((v) => !v)}>{writing ? '작성 취소' : '글쓰기'}</Button>}
      </div>
      {writing && (
        <div className="space-y-3 rounded-2xl bg-surface p-5">
          <CatRadios name="sr-cat" cats={ROOM_CATS} value={f.category} onChange={(c) => setF((x) => ({ ...x, category: c }))} />
          <input aria-label="제목" value={f.title} maxLength={60} onChange={(e) => setF((x) => ({ ...x, title: e.target.value }))} placeholder="제목 (2~60자)" className="h-12 w-full rounded-xl border border-ink-line bg-paper px-3 text-[16px]" />
          <textarea aria-label="내용" value={f.body} rows={5} maxLength={2000} onChange={(e) => setF((x) => ({ ...x, body: e.target.value }))} placeholder="내용 (5자 이상)" className="w-full rounded-xl border border-ink-line bg-paper p-3 text-[16px]" />
          <AttachPicker id="sr-attach" value={files} onChange={setFiles} />
          {needAck && <label className="flex items-start gap-2 rounded-xl bg-cobalt-tint p-3 text-sm text-cobalt"><input type="checkbox" className="mt-1" checked={ack} onChange={(e) => setAck(e.target.checked)} />{summary.notice.text}</label>}
          <XMsg r={r} />
          <Button size="lg" className="w-full" onClick={submit} disabled={busy || (needAck && !ack) || f.title.trim().length < 2 || f.body.trim().length < 5}>등록하기</Button>
        </div>
      )}
      <div className="flex gap-2" role="group" aria-label="게시판 보기">
        {([['posts', '전체 글'], ['files', '자료 모아보기']] as const).map(([k, l]) => <Chip key={k} active={view === k} onClick={() => setView(k)}>{l}</Chip>)}
      </div>
      {view === 'files' ? <RoomFiles id={id} /> : posts.loading ? <Spinner /> : items.length === 0 ? <Empty title="아직 게시글이 없어요" desc="첫 글을 남겨보세요." /> : (
        <ul className="space-y-3">
          {items.map((p) => (
            <li key={p.id} className="rounded-2xl bg-surface">
              <Link href={`/community/${p.id}`} className="block w-full p-5 pb-3 text-left">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Tag tone={catTone(p.category)}>{p.category}</Tag>
                  {!p.isPublic && <Tag tone="gold">참여자 전용</Tag>}
                  <span className="font-semibold text-ink">{p.author}</span><span className="text-ink-mute">· {ago(p.createdAt)}</span>
                  <AttachBadge count={p.attachmentCount} />
                </div>
                <h3 className="mt-2 font-bold">{p.title}</h3>
                <p className="mt-1 line-clamp-2 whitespace-pre-wrap break-words text-sm text-ink-soft">{p.body}</p>
              </Link>
              <div className="flex items-center justify-between px-3 pb-3"><span className="px-2 text-xs text-ink-mute">댓글 {p.commentCount} · 좋아요 {p.likeCount}</span></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type RoomFile = Attachment & { postId: string; postTitle: string; author: string; createdAt: string };
/** 자료 모아보기: 이 방 글에 붙은 사진·PDF (참여자만, 서버에서 확인) */
function RoomFiles({ id }: { id: string }) {
  const list = useApi<RoomFile[]>(`/study-rooms/${id}/files`);
  const [err, setErr] = useState<string | null>(null);
  const download = async (a: Attachment) => { setErr(null); if (!(await downloadAttachment(a))) setErr('파일을 내려받지 못했어요.'); };
  if (list.loading) return <Spinner />;
  const rows = list.data ?? [];
  if (!rows.length) return <Empty title="아직 올라온 자료가 없어요" desc="글쓰기에서 사진이나 PDF를 첨부하면 여기에 모여요." />;
  return (
    <ul className="space-y-2" data-testid="room-files">
      {rows.map((a) => (
        <li key={a.id} className="space-y-1">
          <FileRow a={a} onDownload={download} meta={`${a.postTitle} · ${a.author} · ${ago(a.createdAt)}`} />
          <Link href={`/community/${a.postId}`} className="xp-link ml-1 text-xs">글 보기</Link>
        </li>
      ))}
      {err && <p className="rf-msg is-err" role="alert">{err}</p>}
    </ul>
  );
}

/** 데모 SrRoomSettings: 학습 성취·메이트 성장 공유 (방마다, 기본 꺼짐) */
function RoomSettings({ id }: { id: string }) {
  const [on, setOn] = useState<boolean | null>(null); const [err, setErr] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<{ userId: string; nickname: string }[] | null>(null);
  useEffect(() => {
    api<{ enabled: boolean }>(`/study-rooms/${id}/share-consent`).then((r) => setOn(r.enabled)).catch(() => setOn(false));
    api<{ userId: string; nickname: string }[]>('/me/blocks').then(setBlocked).catch(() => setBlocked([]));
  }, [id]);
  const toggle = async () => {
    setErr(null);
    try { const r = await api<{ enabled: boolean }>(`/study-rooms/${id}/share-consent`, { method: 'PUT', json: { enabled: !on } }); setOn(r.enabled); }
    catch (e) { setErr(e instanceof ApiError ? e.message : '바꾸지 못했어요.'); }
  };
  return (
    <div className="space-y-4">
      <div className="card p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-bold">학습 성취·메이트 성장 공유</h3>
            <p className="mt-1 text-sm text-ink-soft">동의한 경우에만, 실제로 공부를 완료하거나 메이트가 성장했을 때 이 방에 1회 공유돼요. 기본값은 꺼짐이에요.</p>
          </div>
          <button type="button" role="switch" aria-checked={!!on} aria-label="성취 공유 동의" disabled={on === null} onClick={toggle}
            className={cx('relative h-8 w-14 shrink-0 rounded-full transition', on ? 'bg-cobalt' : 'bg-ink/20')}>
            <span className={cx('absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all', on ? 'left-7' : 'left-1')} />
          </button>
        </div>
        {err && <p role="alert" className="mt-2 text-sm text-risk">{err}</p>}
      </div>
      <div className="card p-5">
        <h3 className="font-bold">차단한 사용자</h3>
        {blocked === null ? <Spinner /> : blocked.length === 0 ? <p className="mt-1 text-sm text-ink-soft">차단한 사용자가 없어요.</p> : (
          <ul className="mt-2 divide-y divide-ink-line">{blocked.map((b) => (
            <li key={b.userId} className="flex items-center justify-between py-2 text-sm"><span>{b.nickname || '알 수 없음'}</span>
              <button type="button" className="min-h-[36px] rounded-lg px-3 text-xs font-semibold text-cobalt hover:bg-cobalt-tint" onClick={async () => { await api(`/me/blocks/${b.userId}`, { method: 'DELETE' }).catch(() => undefined); setBlocked((l) => (l ?? []).filter((x) => x.userId !== b.userId)); }}>차단 해제</button></li>
          ))}</ul>
        )}
      </div>
    </div>
  );
}
