'use client';
/** 커뮤니티·스터디룸 게시판 공통 부품 (데모 v3.0 PbOrigin·SrMyRoomsStrip·PbComments·PbReportModal·CmListPage 카드) */
import { Heart, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { RfPill } from './booster';
import { Button, cx, Tag, type TagTone } from './demo-ui';
import { AttachBadge } from './attachments';
import { Modal } from './modal';

export const COMMUNITY_CATS = ['질문', '응원', '학습 기록', '합격 후기'];
export const ROOM_CATS = ['질문', '자료·팁', '스터디 모집', '응원'];
export const ALL_CATS = [...new Set([...COMMUNITY_CATS, ...ROOM_CATS])];
export const PB_REASONS = ['욕설·비방', '광고·도배', '개인정보 노출', '허위 정보', '기타'];

export interface PostItem {
  id: string; category: string; title: string; body: string; author: string; authorId: string; mine: boolean; liked: boolean;
  certId: string | null; certName: string | null; origin: 'COMMUNITY' | 'STUDY_ROOM'; roomId: string | null; roundLabel: string | null; isPublic: boolean;
  likeCount: number; commentCount: number; viewCount: number; editedAt: string | null; createdAt: string;
  attachmentCount?: number; hasImage?: boolean;
}

/** 데모 vf — 방금 / n분 전 / n시간 전 / n일 전 */
export const ago = (iso: string) => {
  const t = (Date.now() - new Date(iso).getTime()) / 1000;
  return t < 60 ? '방금' : t < 3600 ? `${Math.floor(t / 60)}분 전` : t < 86400 ? `${Math.floor(t / 3600)}시간 전` : `${Math.floor(t / 86400)}일 전`;
};

export const catTone = (c: string): TagTone => (c === '합격 후기' ? 'clear' : c === '질문' ? 'cobalt' : c === '스터디 모집' ? 'clear' : 'mute');

export function PbOrigin({ p }: { p: Pick<PostItem, 'origin' | 'certName' | 'roundLabel'> }) {
  if (p.origin === 'STUDY_ROOM') return (
    <span className="rf-row xp-tags">
      <RfPill tone="cobalt">스터디룸 작성</RfPill>
      {p.certName && <RfPill tone="mute">{p.certName}</RfPill>}
      {p.roundLabel && <RfPill tone="mute">{p.roundLabel}</RfPill>}
    </span>
  );
  return p.certName ? <RfPill tone="mute">{p.certName}</RfPill> : null;
}

/** 목록 카드 — 좋아요는 로그인 회원만 (비회원은 로그인 안내로) */
export function PostCard({ p, onLike }: { p: PostItem; onLike?: (p: PostItem) => void }) {
  return (
    <li className="rounded-2xl bg-surface">
      <Link href={`/community/${p.id}`} className="block p-5 pb-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Tag tone={catTone(p.category)}>{p.category}</Tag>
          <PbOrigin p={p} />
          <span className="text-ink-mute">· {p.author} · {ago(p.createdAt)}{p.editedAt ? ' · 수정됨' : ''}</span>
          <AttachBadge count={p.attachmentCount} />
        </div>
        <h2 className="mt-2 font-bold">{p.title}</h2>
        <p className="mt-1 line-clamp-2 text-sm text-ink-soft">{p.body}</p>
      </Link>
      <div className="flex gap-1 px-3 pb-3">
        <button type="button" onClick={() => onLike?.(p)} aria-pressed={p.liked} aria-label={`좋아요 ${p.likeCount}`} className="flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-sm text-ink-soft hover:bg-ink/5">
          <Heart size={16} className={p.liked ? 'fill-risk text-risk' : ''} aria-hidden /> {p.likeCount}
        </button>
        <Link href={`/community/${p.id}`} className="flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-sm text-ink-soft hover:bg-ink/5" aria-label={`댓글 ${p.commentCount}`}>
          <MessageCircle size={16} aria-hidden /> {p.commentCount}
        </Link>
        <span className="flex min-h-[44px] items-center px-2 text-xs text-ink-mute">조회 {p.viewCount}</span>
      </div>
    </li>
  );
}

interface Enr { id: string; status: string; offering: { id: string; certName: string; round: string } }
/** 데모 SrMyRoomsStrip — 내가 참여 중인 회차 스터디룸 (실제 참여 기록만) */
export function MyRoomsStrip({ enabled }: { enabled: boolean }) {
  const { data } = useApi<Enr[]>(enabled ? '/me/enrollments' : null);
  const list = (data ?? []).filter((e) => e.status !== 'CANCELLED');
  if (!list.length) return null;
  return (
    <section className="mb-5" aria-label="내 스터디룸">
      <h2 className="mb-2 text-sm font-semibold text-ink-mute">내 스터디룸 · 같은 회차 참여자 전용</h2>
      <div className="scroll-x flex gap-3">
        {list.map((e) => (
          <Link key={e.id} href={`/study-room/${e.offering.id}`} className="flex min-w-[220px] flex-col rounded-2xl bg-surface p-4 hover:ring-2 hover:ring-cobalt">
            <span className="font-bold">{e.offering.certName}</span>
            <span className="mt-0.5 text-xs text-ink-mute">{e.offering.round}</span>
            <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-cobalt">입장하기 ›</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export type Msg = { ok: boolean; text: string } | null;
export const XMsg = ({ r }: { r: Msg }) => (r ? <p className={cx('rf-msg', r.ok ? 'is-ok' : 'is-err')} role={r.ok ? 'status' : 'alert'}>{r.text}</p> : null);
export const errText = (e: unknown, fb = '처리하지 못했어요.') => (e instanceof ApiError ? e.message : fb);

/** 데모 PbReportModal — 사유 칩 선택 후 신고 접수 (서버 /reports) */
export function ReportModal({ target, onClose, onDone }: { target: { type: 'POST' | 'COMMENT' | 'CHAT'; id: string } | null; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState(PB_REASONS[0]);
  const [r, setR] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!target) return;
    setBusy(true);
    try { await api('/reports', { method: 'POST', json: { targetType: target.type, targetId: target.id, reason } }); setR(null); onDone(); onClose(); }
    catch (e) { setR({ ok: false, text: errText(e, '신고하지 못했어요.') }); } finally { setBusy(false); }
  };
  return (
    <Modal open={!!target} onClose={onClose} title="신고하기">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {PB_REASONS.map((x) => (
            <button key={x} type="button" aria-pressed={reason === x} onClick={() => setReason(x)} className={cx('min-h-[40px] rounded-full px-4 text-sm font-semibold', reason === x ? 'bg-night text-white' : 'bg-paper text-ink-soft')}>{x}</button>
          ))}
        </div>
        <p className="text-xs text-ink-mute">신고한 내용은 운영 검토 전까지 내 화면에서 가려져요.</p>
        <XMsg r={r} />
        <Button size="lg" className="w-full" onClick={submit} disabled={busy}>신고 접수</Button>
      </div>
    </Modal>
  );
}

export function CatRadios({ cats, value, onChange, name }: { cats: string[]; value: string; onChange: (c: string) => void; name: string }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">카테고리</legend>
      <div className="flex flex-wrap gap-2">
        {cats.map((m) => (
          <label key={m} className={`flex min-h-[40px] cursor-pointer items-center rounded-full px-4 text-sm font-semibold ${value === m ? 'bg-night text-white' : 'bg-paper text-ink-soft'}`}>
            <input type="radio" name={name} className="sr-only" checked={value === m} onChange={() => onChange(m)} />{m}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
