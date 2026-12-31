'use client';
/** 커뮤니티 글 상세 — 데모 v3.0 CmDetailPage. 수정·삭제는 작성자만, 신고·차단은 다른 회원 */
import { Heart } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { type Attachment, AttachmentList, AttachPicker } from '@/components/attachments';
import { ago, errText, type Msg, PbOrigin, type PostItem, ReportModal, XMsg } from '@/components/community';
import { Button, ButtonLink, Empty, PageHead, Tag } from '@/components/demo-ui';
import { Spinner } from '@/components/ui';

interface Comment { id: string; authorId: string; author: string; body: string; deleted: boolean; mine: boolean; createdAt: string }
type Post = PostItem & { comments: Comment[]; attachments: Attachment[] };

export default function PostPage() {
  const { id } = useParams<{ id: string }>(); const router = useRouter(); const { me } = useAuth();
  const p = useApi<Post>(`/community/posts/${id}`);
  const rooms = useApi<{ offering: { id: string }; status: string }[]>(me ? '/me/enrollments' : null);
  const [c, setC] = useState(''); const [r, setR] = useState<Msg>(null); const [cr, setCr] = useState<Msg>(null);
  const [ed, setEd] = useState<{ title: string; body: string; files: Attachment[] } | null>(null);
  const [rep, setRep] = useState<{ type: 'POST' | 'COMMENT'; id: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (p.loading) return <Spinner />;
  if (p.error || !p.data) return <Empty title="게시글을 찾을 수 없어요" desc="삭제됐거나 숨겨진 글, 또는 없는 주소예요." action={<ButtonLink href="/community">커뮤니티로</ButtonLink>} />;
  const d = p.data;
  const inRoom = d.origin === 'STUDY_ROOM' && !!d.roomId && (rooms.data ?? []).some((e) => e.offering.id === d.roomId && e.status !== 'CANCELLED');
  const needLogin = () => { router.push(`/login?next=/community/${id}`); };

  const like = async () => {
    if (!me) return needLogin();
    try { const res = await api<{ liked: boolean; likeCount: number }>(`/community/posts/${id}/like`, { method: d.liked ? 'DELETE' : 'PUT' }); p.setData({ ...d, ...res }); }
    catch (e) { setR({ ok: false, text: errText(e) }); }
  };
  const save = async () => {
    if (!ed) return; setBusy(true);
    try { await api(`/community/posts/${id}`, { method: 'PATCH', json: { title: ed.title, body: ed.body, attachmentIds: ed.files.map((f) => f.id) } }); setEd(null); setR({ ok: true, text: '수정했어요' }); p.reload(); }
    catch (e) { setR({ ok: false, text: errText(e, '수정하지 못했어요.') }); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!window.confirm(d.origin === 'STUDY_ROOM' ? '이 글을 삭제할까요? 스터디룸 게시판에서도 함께 삭제돼요.' : '이 글을 삭제할까요?')) return;
    try { await api(`/community/posts/${id}`, { method: 'DELETE' }); router.push('/community'); } catch (e) { setR({ ok: false, text: errText(e) }); }
  };
  const block = async () => {
    if (!window.confirm(`${d.author}님을 차단할까요? 차단한 사람의 글과 댓글이 보이지 않아요.`)) return;
    try { await api(`/me/blocks/${d.authorId}`, { method: 'PUT' }); router.push('/community'); } catch (e) { setR({ ok: false, text: errText(e) }); }
  };
  const send = async () => {
    if (!c.trim()) return; setCr(null);
    try { await api(`/community/posts/${id}/comments`, { method: 'POST', json: { body: c } }); setC(''); p.reload(); }
    catch (e) { setCr({ ok: false, text: errText(e, '댓글을 남기지 못했어요.') }); }
  };
  const delComment = async (cid: string) => { try { await api(`/community/comments/${cid}`, { method: 'DELETE' }); p.reload(); } catch (e) { setCr({ ok: false, text: errText(e) }); } };
  const live = d.comments.filter((x) => !x.deleted).length;

  return (
    <div className="mx-auto max-w-2xl">
      <PageHead title="" back={{ href: '/community', label: '커뮤니티' }} />
      <article className="-mt-6 rounded-3xl bg-surface p-6">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Tag tone={d.category === '합격 후기' ? 'clear' : 'mute'}>{d.category}</Tag>
          <PbOrigin p={d} />
        </div>
        {ed ? (
          <div className="rf-mt12">
            <input className="rf-input" aria-label="제목" value={ed.title} maxLength={60} onChange={(e) => setEd((x) => x && { ...x, title: e.target.value })} />
            <textarea className="rf-input rf-mt8" aria-label="내용" rows={6} value={ed.body} maxLength={2000} onChange={(e) => setEd((x) => x && { ...x, body: e.target.value })} />
            <div className="rf-mt8"><AttachPicker id="ed-attach" value={ed.files} onChange={(files) => setEd((x) => x && { ...x, files })} /></div>
            {d.origin === 'STUDY_ROOM' && <p className="rf-fine">수정 내용은 스터디룸 게시판과 커뮤니티에 동시에 반영돼요.</p>}
            <div className="rf-row rf-mt8">
              <Button size="sm" onClick={save} disabled={busy}>저장</Button>
              <Button size="sm" variant="ghost" onClick={() => setEd(null)}>취소</Button>
            </div>
          </div>
        ) : (
          <>
            <h1 className="mt-3 text-2xl font-bold leading-snug">{d.title}</h1>
            <div className="mt-2 text-sm text-ink-mute">{d.author} · {ago(d.createdAt)}{d.editedAt ? ' · 수정됨' : ''} · 조회 {d.viewCount}</div>
            <p className="mt-5 whitespace-pre-wrap break-words text-[16px] leading-relaxed">{d.body}</p>
            <AttachmentList items={d.attachments ?? []} loggedIn={!!me} />
          </>
        )}
        <div className="rf-row rf-mt12">
          <button type="button" onClick={like} aria-pressed={d.liked} className="flex min-h-[44px] items-center gap-2 rounded-xl border border-ink-line px-4 text-sm font-semibold">
            <Heart size={16} className={d.liked ? 'fill-risk text-risk' : ''} aria-hidden /> 좋아요 {d.likeCount}
          </button>
          {inRoom && <ButtonLink href={`/study-room/${d.roomId}`} size="sm" variant="outline">스터디룸에서 보기</ButtonLink>}
          {d.mine && !ed && <Button size="sm" variant="ghost" onClick={() => setEd({ title: d.title, body: d.body, files: d.attachments ?? [] })}>수정</Button>}
          {d.mine && <Button size="sm" variant="ghost" onClick={remove}>삭제</Button>}
          {me && !d.mine && <Button size="sm" variant="ghost" onClick={() => setRep({ type: 'POST', id: d.id })}>신고</Button>}
          {me && !d.mine && <Button size="sm" variant="ghost" onClick={block}>작성자 차단</Button>}
        </div>
        <XMsg r={r} />
      </article>

      <section className="mt-4 rounded-3xl bg-surface p-6" aria-label="댓글">
        <h2 className="font-bold">댓글 {live}</h2>
        {d.comments.length === 0 ? <p className="rf-empty">첫 댓글로 응원을 남겨보세요.</p> : (
          <ul className="mt-3 space-y-3">
            {d.comments.map((cm) => (
              <li key={cm.id} className="rounded-xl bg-paper p-3">
                {cm.deleted ? <p className="rf-fine">작성자가 삭제한 댓글이에요.</p> : (
                  <>
                    <div className="rf-row rf-between">
                      <span className="text-xs text-ink-mute">{cm.author} · {ago(cm.createdAt)}</span>
                      <span className="rf-row">
                        {cm.mine && <button type="button" className="xp-link" onClick={() => delComment(cm.id)}>삭제</button>}
                        {me && !cm.mine && <button type="button" className="xp-link" onClick={() => setRep({ type: 'COMMENT', id: cm.id })}>신고</button>}
                      </span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap break-words text-[15px]">{cm.body}</p>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="xp-notice-sm">댓글은 플릿 전체 커뮤니티에 공개돼요{d.origin === 'STUDY_ROOM' ? ' (스터디룸 게시판에도 같은 댓글로 보여요)' : ''}.</p>
        {me ? (
          <div className="mt-3 flex gap-2">
            <label htmlFor="cm-comment" className="sr-only">댓글 입력</label>
            <input id="cm-comment" value={c} maxLength={500} onChange={(e) => setC(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && c.trim()) send(); }}
              placeholder="댓글을 입력하세요" className="h-12 min-w-0 flex-1 rounded-xl border border-ink-line bg-paper px-3 text-[16px]" />
            <Button disabled={!c.trim()} onClick={send}>등록</Button>
          </div>
        ) : <p className="mt-3 text-sm text-ink-mute"><Link className="font-semibold text-cobalt" href={`/login?next=/community/${id}`}>로그인</Link> 후 댓글을 남길 수 있어요.</p>}
        <XMsg r={cr} />
      </section>
      <ReportModal target={rep} onClose={() => setRep(null)} onDone={() => { setR({ ok: true, text: '신고가 접수됐어요. 운영 검토 전까지 내 화면에서 가려져요.' }); p.reload(); }} />
    </div>
  );
}
