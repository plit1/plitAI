'use client';
/**
 * 게시글 첨부 (커뮤니티·스터디룸 자료, D-076)
 * - 고르는 즉시 서버에 올리고(사진 위치정보는 서버가 제거), 글 등록 때 첨부 ID 목록을 함께 보낸다
 * - 내려받기는 로그인 토큰이 필요해 fetch → blob URL 로 표시한다
 */
import { FileText, ImageIcon, Paperclip, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError, currentToken, refresh } from '@/lib/api';

export interface Attachment { id: string; name: string; type: string; size: number; isImage: boolean }
export const ATTACH_MAX = 4;
const MAX_MB = 5;

export const fileSize = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`);

/** 인증이 필요한 첨부를 blob 으로 받기 (만료 토큰이면 한 번 갱신) */
async function fetchBlob(id: string): Promise<Blob | null> {
  const get = () => fetch(`/api/v1/community/attachments/${id}`, { headers: { Authorization: `Bearer ${currentToken() ?? ''}` }, credentials: 'same-origin' });
  let r = await get();
  if (r.status === 401 && (await refresh())) r = await get();
  return r.ok ? r.blob() : null;
}

/** 받은 파일을 원래 이름으로 저장 (링크를 문서에 붙여야 모든 브라우저가 download 이름을 따름) */
export async function downloadAttachment(a: Attachment): Promise<boolean> {
  const b = await fetchBlob(a.id);
  if (!b) return false;
  const el = document.createElement('a'); el.href = URL.createObjectURL(b); el.download = a.name; el.style.display = 'none';
  document.body.appendChild(el); el.click(); el.remove();
  setTimeout(() => URL.revokeObjectURL(el.href), 10_000);
  return true;
}

/** 글쓰기·수정 창의 첨부 고르기. value 는 최종 첨부 목록, 새로 올린 것만 빼면 서버에서도 바로 취소 */
export function AttachPicker({ value, onChange, id = 'attach' }: { value: Attachment[]; onChange: (v: Attachment[]) => void; id?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const pick = async (files: FileList | null) => {
    if (!files?.length) return;
    setErr(null);
    const room = ATTACH_MAX - value.length;
    const list = [...files].slice(0, Math.max(0, room));
    if (files.length > room) setErr(`첨부는 글 하나에 ${ATTACH_MAX}개까지예요.`);
    setBusy(true);
    const added: Attachment[] = [];
    for (const f of list) {
      if (f.size > MAX_MB * 1024 * 1024) { setErr(`${f.name}: ${MAX_MB}MB 이하 파일만 올릴 수 있어요.`); continue; }
      try {
        const fd = new FormData(); fd.append('file', f, f.name);
        added.push(await api<Attachment>('/uploads/post-attachment', { method: 'POST', body: fd }));
      } catch (e) { setErr(`${f.name}: ${e instanceof ApiError ? e.message : '올리지 못했어요.'}`); }
    }
    setBusy(false);
    if (input.current) input.current.value = '';
    if (added.length) { setFresh((s) => new Set([...s, ...added.map((a) => a.id)])); onChange([...value, ...added]); }
  };
  const remove = (a: Attachment) => {
    onChange(value.filter((x) => x.id !== a.id));
    if (fresh.has(a.id)) api(`/uploads/post-attachment/${a.id}`, { method: 'DELETE' }).catch(() => { /* 남아도 24시간 뒤 서버가 정리 */ });
  };
  return (
    <div data-testid="attach-picker">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={`${id}-file`} className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-semibold hover:bg-ink/5 ${value.length >= ATTACH_MAX || busy ? 'pointer-events-none opacity-50' : ''}`}>
          <Paperclip size={16} aria-hidden /> {busy ? '올리는 중…' : '파일 첨부'}
        </label>
        <input ref={input} id={`${id}-file`} type="file" accept="image/jpeg,image/png,application/pdf" multiple className="sr-only" disabled={value.length >= ATTACH_MAX || busy} onChange={(e) => pick(e.target.files)} />
        <span className="text-xs text-ink-mute">JPG·PNG·PDF, 파일당 {MAX_MB}MB, 최대 {ATTACH_MAX}개 · 사진의 위치정보는 자동으로 지워져요</span>
      </div>
      {value.length > 0 && (
        <ul className="mt-2 space-y-1.5" aria-label="첨부한 파일">
          {value.map((a) => (
            <li key={a.id} className="flex items-center gap-2 rounded-lg bg-ink/5 px-3 py-1.5 text-sm">
              {a.isImage ? <ImageIcon size={16} aria-hidden /> : <FileText size={16} aria-hidden />}
              <span className="min-w-0 flex-1 truncate">{a.name}</span>
              <span className="text-xs text-ink-mute">{fileSize(a.size)}</span>
              <button type="button" onClick={() => remove(a)} aria-label={`${a.name} 빼기`} className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-ink/10"><X size={16} aria-hidden /></button>
            </li>
          ))}
        </ul>
      )}
      {err && <p className="rf-msg is-err" role="alert">{err}</p>}
    </div>
  );
}

function ImageThumb({ a }: { a: Attachment }) {
  const [url, setUrl] = useState<string | null>(null); const [failed, setFailed] = useState(false);
  useEffect(() => {
    let u: string | null = null; let live = true;
    fetchBlob(a.id).then((b) => { if (!live) return; if (!b) { setFailed(true); return; } u = URL.createObjectURL(b); setUrl(u); });
    return () => { live = false; if (u) URL.revokeObjectURL(u); };
  }, [a.id]);
  if (failed) return <div className="flex h-32 items-center justify-center rounded-xl bg-ink/5 text-xs text-ink-mute">사진을 불러오지 못했어요</div>;
  if (!url) return <div className="h-32 animate-pulse rounded-xl bg-ink/5" aria-label={`${a.name} 불러오는 중`} />;
  return (
    <a href={url} target="_blank" rel="noopener" className="block overflow-hidden rounded-xl border border-line">
      {/* 인증이 필요한 blob URL 이라 next/image 대신 img */}
      <img src={url} alt={a.name} className="max-h-80 w-full bg-ink/5 object-contain" />
    </a>
  );
}

/** 글 상세의 첨부: 사진은 미리보기, PDF 는 내려받기. 비로그인은 안내만 */
export function AttachmentList({ items, loggedIn }: { items: Attachment[]; loggedIn: boolean }) {
  const [err, setErr] = useState<string | null>(null);
  if (!items.length) return null;
  if (!loggedIn) return <p className="mt-4 flex items-center gap-1.5 rounded-xl bg-ink/5 px-4 py-3 text-sm text-ink-soft"><Paperclip size={16} aria-hidden /> 첨부 {items.length}개 — 로그인하면 볼 수 있어요.</p>;
  const download = async (a: Attachment) => { setErr(null); if (!(await downloadAttachment(a))) setErr('파일을 내려받지 못했어요.'); };
  const images = items.filter((a) => a.isImage); const files = items.filter((a) => !a.isImage);
  return (
    <section className="mt-4 space-y-2" aria-label="첨부" data-testid="post-attachments">
      {images.length > 0 && <div className="grid gap-2 sm:grid-cols-2">{images.map((a) => <ImageThumb key={a.id} a={a} />)}</div>}
      {files.map((a) => <FileRow key={a.id} a={a} onDownload={download} />)}
      {err && <p className="rf-msg is-err" role="alert">{err}</p>}
    </section>
  );
}

export function FileRow({ a, onDownload, meta }: { a: Attachment; onDownload: (a: Attachment) => void; meta?: string }) {
  return (
    <button type="button" onClick={() => onDownload(a)} className="flex min-h-[44px] w-full items-center gap-2 rounded-xl border border-line px-3 py-2 text-left text-sm hover:bg-ink/5">
      {a.isImage ? <ImageIcon size={18} className="shrink-0 text-plit-blue-500" aria-hidden /> : <FileText size={18} className="shrink-0 text-plit-blue-500" aria-hidden />}
      <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{a.name}</span>{meta && <span className="block truncate text-xs text-ink-mute">{meta}</span>}</span>
      <span className="shrink-0 text-xs text-ink-mute">{fileSize(a.size)} · 내려받기</span>
    </button>
  );
}

/** 목록에서 첨부 표시 */
export const AttachBadge = ({ count }: { count?: number }) => (count ? <span className="inline-flex items-center gap-0.5 text-xs text-ink-mute" aria-label={`첨부 ${count}개`}><Paperclip size={12} aria-hidden />{count}</span> : null);

