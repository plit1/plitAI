'use client';
/** 챌린지 오픈런 공통 — 데모 v3.0 OrRequestCard. 희망 인원·목표는 서버 값만 (시연 인원 없음) */
import { Heart, Share2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import type { Tone } from './booster';
import { CertPhoto } from './cert-art';
import { errText } from './community';
import { Button, ButtonLink, cx } from './demo-ui';
import { FIELD_LABEL } from './ui';

export interface OrReq { id: string; title: string; category: string; round: string | null; reason: string | null; status: string; interestCount: number; targetCount: number; progress: number; linkedOfferingId: string | null; createdAt: string; interested?: boolean; reviewNote?: string | null }

export const OR_ST: Record<string, { label: string; tone: Tone | 'dark' }> = {
  PENDING_REVIEW: { label: '검토 대기', tone: 'gold' }, COLLECTING: { label: '모집 중', tone: 'cobalt' }, THRESHOLD_REACHED: { label: '목표 달성 · 개설 심사 대기', tone: 'clear' },
  UNDER_REVIEW: { label: '개설 심사 중', tone: 'gold' }, OPENED: { label: '정식 오픈', tone: 'dark' }, REJECTED: { label: '반려', tone: 'risk' },
};
export const OR_PUBLIC = ['COLLECTING', 'THRESHOLD_REACHED', 'UNDER_REVIEW', 'OPENED'];
const OR_VOTABLE = ['COLLECTING', 'THRESHOLD_REACHED'];
export const StPill = ({ s }: { s: string }) => { const x = OR_ST[s] ?? { label: s, tone: 'mute' as const }; return <span className={`rf-pill rf-t-${x.tone}`}>{x.label}</span>; };

export function OrRequestCard({ req, mine, big, loggedIn, onChanged }: { req: OrReq; mine: boolean; big?: boolean; loggedIn: boolean; onChanged: () => void }) {
  const router = useRouter();
  const [note, setNote] = useState(''); const [busy, setBusy] = useState(false);
  const pct = req.progress, votable = OR_VOTABLE.includes(req.status);
  const share = async () => {
    const url = `${window.location.origin}/open-run/${req.id}`;
    try { if (navigator.share) { await navigator.share({ title: `PLIT 챌린지 오픈런 · ${req.title}`, text: '이 자격증 챌린지가 열리도록 관심 표시해 주세요!', url }); return; } } catch { return; }
    try { await navigator.clipboard.writeText(url); setNote('요청 링크를 복사했어요 · 관심 표시는 추천 보상과 무관해요'); } catch { setNote('복사하지 못했어요'); }
  };
  const toggle = async () => {
    if (!loggedIn) { router.push(`/login?next=${big ? `/open-run/${req.id}` : '/open-run'}`); return; }
    setBusy(true); setNote('');
    try { await api(`/open-run/${req.id}/interest`, { method: mine ? 'DELETE' : 'PUT', json: {} }); onChanged(); }
    catch (e) { setNote(errText(e)); } finally { setBusy(false); }
  };
  return (
    <article className={cx('rf-req', big && 'is-big')}>
      <div className="rf-req-media">
        <CertPhoto cert={{ id: req.id, name: req.title, field: req.category }} className="rf-req-img" alt={`${req.title} 개설 요청 대표 이미지 (일러스트)`} />
        <div className="rf-req-badges"><span className="rf-b-req">개설 요청</span><span className="rf-b-not">정식 챌린지 아님</span></div>
      </div>
      <div className="rf-req-body">
        <div className="rf-row rf-between"><span className="rf-fine">{FIELD_LABEL[req.category] ?? req.category}</span><StPill s={req.status} /></div>
        <h3 className="rf-req-title">{big ? req.title : <Link href={`/open-run/${req.id}`}>{req.title}</Link>}</h3>
        <p className={cx('rf-muted', !big && 'rf-clamp')}>{req.reason || '함께 준비할 도전자를 모으고 있어요.'}</p>
        {req.round && <p className="rf-fine">희망 시기 · {req.round}</p>}
        <div className="rf-req-count"><span><b className="num">{req.interestCount.toLocaleString('ko-KR')}</b>명 희망</span><span className="rf-fine">{req.interestCount} / {req.targetCount}명 · {pct}%</span></div>
        <div className="h-2 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-label={`${req.title} 관심 달성률`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <div className={cx('h-full rounded-full', pct >= 100 ? 'bg-clear' : 'bg-cobalt')} style={{ width: `${pct}%` }} />
        </div>
        <div className="rf-row rf-mt12">
          {req.status === 'OPENED' && req.linkedOfferingId ? <ButtonLink href={`/challenges/${req.linkedOfferingId}`} size="sm">정식 챌린지 참여하기</ButtonLink>
            : votable ? <Button size="sm" variant={mine ? 'outline' : 'primary'} onClick={toggle} aria-pressed={mine} disabled={busy}><Heart size={16} aria-hidden />{mine ? '관심 취소' : '나도 참여하고 싶어요'}</Button>
              : <Button size="sm" variant="outline" disabled>{req.status === 'UNDER_REVIEW' ? '개설 심사 중' : '관심 표시 마감'}</Button>}
          <Button size="sm" variant="ghost" onClick={share} aria-label={`${req.title} 요청 공유하기`}><Share2 size={16} aria-hidden />공유</Button>
          {!big && <ButtonLink size="sm" variant="ghost" href={`/open-run/${req.id}`}>자세히</ButtonLink>}
        </div>
        {mine && votable && <p className="rf-fine rf-ok-text">관심 표시 완료 · 참여·결제·포인트 적립은 생기지 않아요</p>}
        {note && <p className="rf-fine" role="status">{note}</p>}
      </div>
    </article>
  );
}
