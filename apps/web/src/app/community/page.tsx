'use client';
/** 커뮤니티 목록 — 데모 v3.0 CmListPage. 실제 글만, 출처·유형·자격증·정렬은 서버 필터 */
import { PenLine } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { type Attachment, AttachPicker } from '@/components/attachments';
import { ALL_CATS, CatRadios, COMMUNITY_CATS, errText, MyRoomsStrip, PostCard, type Msg, type PostItem, XMsg } from '@/components/community';
import { Button, Chip, Empty, PageHead } from '@/components/demo-ui';
import { Modal } from '@/components/modal';
import { ErrorBox, Spinner } from '@/components/ui';

type Page = { items: PostItem[]; nextCursor: string | null };
interface Cert { id: string; name: string }

export default function Community() {
  const { me } = useAuth(); const router = useRouter();
  const [src, setSrc] = useState(''); const [cat, setCat] = useState(''); const [cert, setCert] = useState(''); const [sort, setSort] = useState<'recent' | 'popular' | 'comments'>('recent');
  const params = new URLSearchParams(Object.entries({ origin: src, category: cat, certId: cert, sort }).filter(([, v]) => v)).toString();
  const list = useApi<Page>(`/community/posts?${params}`);
  const certs = useApi<{ items: Cert[] }>('/certifications?sort=name&take=100');
  const [items, setItems] = useState<PostItem[]>([]); const [next, setNext] = useState<string | null>(null); const [more, setMore] = useState(false);
  useEffect(() => { if (list.data) { setItems(list.data.items); setNext(list.data.nextCursor); } }, [list.data]);

  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ category: '학습 기록', title: '', body: '', certId: '' });
  const [files, setFiles] = useState<Attachment[]>([]);
  const [r, setR] = useState<Msg>(null); const [busy, setBusy] = useState(false);

  const write = () => { if (!me) { router.push('/login?next=/community'); return; } setR(null); setOpen(true); };
  const submit = async () => {
    setBusy(true); setR(null);
    try {
      const res = await api<{ id: string }>('/community/posts', { method: 'POST', json: { category: f.category, title: f.title, body: f.body, ...(f.certId ? { certId: f.certId } : {}), ...(files.length ? { attachmentIds: files.map((x) => x.id) } : {}) } });
      setOpen(false); setF({ category: '학습 기록', title: '', body: '', certId: '' }); setFiles([]); router.push(`/community/${res.id}`);
    } catch (e) { setR({ ok: false, text: errText(e, '작성하지 못했어요.') }); } finally { setBusy(false); }
  };
  const like = async (p: PostItem) => {
    if (!me) { router.push('/login?next=/community'); return; }
    try {
      const res = await api<{ liked: boolean; likeCount: number }>(`/community/posts/${p.id}/like`, { method: p.liked ? 'DELETE' : 'PUT' });
      setItems((xs) => xs.map((x) => (x.id === p.id ? { ...x, liked: res.liked, likeCount: res.likeCount } : x)));
    } catch { /* 목록 좋아요 실패는 조용히 — 상세에서 다시 시도 */ }
  };
  const loadMore = async () => {
    if (!next) return; setMore(true);
    try { const res = await api<Page>(`/community/posts?${params}&cursor=${next}`); setItems((xs) => [...xs, ...res.items]); setNext(res.nextCursor); } finally { setMore(false); }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHead title="커뮤니티" desc="같은 목표를 향해 가는 사람들의 기록이에요. 스터디룸 게시글도 같은 글로 함께 보여요."
        right={<Button onClick={write}><PenLine size={16} aria-hidden /> 글쓰기</Button>} />
      <p className="mb-4 rounded-xl border border-dashed border-gold px-4 py-2 text-sm font-semibold text-gold">커뮤니티 활동에는 포인트가 지급되지 않아요.</p>
      <MyRoomsStrip enabled={!!me} />
      <div className="xp-filters">
        <div className="scroll-x flex gap-2" role="group" aria-label="출처">
          {([['', '전체 출처'], ['STUDY_ROOM', '스터디룸 작성'], ['COMMUNITY', '커뮤니티 작성']] as const).map(([v, l]) => <Chip key={v} active={src === v} onClick={() => setSrc(v)}>{l}</Chip>)}
        </div>
        <div className="xp-filter-row">
          <label className="rf-inline">글 유형
            <select className="rf-input rf-sel-sm" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">전체</option>{ALL_CATS.map((c) => <option key={c} value={c}>{c}</option>)}</select>
          </label>
          <label className="rf-inline">자격증
            <select className="rf-input rf-sel-sm" value={cert} onChange={(e) => setCert(e.target.value)}><option value="">전체</option>{(certs.data?.items ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          </label>
          <label className="rf-inline">정렬
            <select className="rf-input rf-sel-sm" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}><option value="recent">최근순</option><option value="popular">추천순</option><option value="comments">댓글순</option></select>
          </label>
        </div>
      </div>
      {list.loading && !items.length ? <Spinner /> : list.error ? <ErrorBox message={list.error.message} onRetry={list.reload} /> : items.length === 0 ? (
        <Empty title="조건에 맞는 글이 없어요" desc="필터를 바꾸거나 첫 글을 남겨보세요." action={<Button onClick={write}>글쓰기</Button>} />
      ) : (
        <>
          <ul className="space-y-3">{items.map((p) => <PostCard key={p.id} p={p} onLike={like} />)}</ul>
          {next && <div className="mt-4 text-center"><Button variant="outline" onClick={loadMore} disabled={more}>{more ? '불러오는 중…' : '더 보기'}</Button></div>}
        </>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="글쓰기">
        <div className="space-y-4">
          <CatRadios name="cm-cat" cats={COMMUNITY_CATS} value={f.category} onChange={(c) => setF((x) => ({ ...x, category: c }))} />
          <div>
            <label className="rf-label" htmlFor="cm-cert">자격증 태그 (선택)</label>
            <select id="cm-cert" className="rf-input" value={f.certId} onChange={(e) => setF((x) => ({ ...x, certId: e.target.value }))}><option value="">선택 안 함</option>{(certs.data?.items ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            <label className="rf-label" htmlFor="cm-title">제목</label>
            <input id="cm-title" className="rf-input" maxLength={60} value={f.title} onChange={(e) => setF((x) => ({ ...x, title: e.target.value }))} placeholder="2자 이상" />
            <label className="rf-label" htmlFor="cm-body">내용</label>
            <textarea id="cm-body" className="rf-input" rows={5} maxLength={2000} value={f.body} onChange={(e) => setF((x) => ({ ...x, body: e.target.value }))} placeholder="5자 이상 · 연락처·외부 링크는 올릴 수 없어요" />
          </div>
          <AttachPicker id="cm-attach" value={files} onChange={setFiles} />
          <XMsg r={r} />
          <Button size="lg" className="w-full" onClick={submit} disabled={busy || f.title.trim().length < 2 || f.body.trim().length < 5}>등록하기</Button>
        </div>
      </Modal>
    </div>
  );
}
