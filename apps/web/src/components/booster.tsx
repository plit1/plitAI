'use client';
/**
 * 플릿 부스터 패스·AI 부스터 공용 UI — 데모 v3.0 BP_ST·BpPill·BpTypeBadge·BpCompareTable·BpMyPassesCard 와 같은 구성.
 * 금액·보상은 서버 정책값(/policy/plans)만 표시한다.
 */
import { ReactNode } from 'react';
import { ButtonLink, cx, dotDate, P, won } from '@/components/demo-ui';

export type Tone = 'clear' | 'mute' | 'gold' | 'risk' | 'cobalt';
export const RfPill = ({ tone = 'mute', children }: { tone?: Tone; children: ReactNode }) => <span className={`rf-pill rf-t-${tone}`}>{children}</span>;

/** 이용권·결제 상태 (데모 BP_ST + 정식 서버 상태값) */
export const BP_ST: Record<string, [string, Tone]> = {
  ACTIVE: ['이용 중', 'clear'], EXPIRED: ['기간 만료', 'mute'], REVOKED: ['회수됨', 'gold'], NONE: ['미보유', 'mute'],
  PAID: ['결제 완료', 'cobalt'], PENDING: ['결제 대기', 'gold'], FAILED: ['결제 실패', 'risk'], CANCELLED: ['취소됨', 'risk'], REFUNDED: ['환불 완료', 'gold'],
};
export const BpPill = ({ st }: { st: string }) => { const v = BP_ST[st] ?? [st, 'mute']; return <RfPill tone={v[1]}>{v[0]}</RfPill>; };
export const BP_SRC: Record<string, string> = { PAYMENT: '결제 구매', ADMIN_GRANT: '운영자 지급', MIGRATED: '기존 참가비 승계' };

/** 만료일이 지났으면 ACTIVE 라도 기간 만료로 표시 */
export const passStatus = (p: { status: string; expiresAt: string }) => (p.status === 'ACTIVE' && Date.parse(p.expiresAt) <= Date.now() ? 'EXPIRED' : p.status);

export interface Plans { policyVersion: string; plans: { plan: 'FREE' | 'PREMIUM'; label: string; labelEn: string; price: number; reward: number }[]; refundDays: number }
export const planOf = (p: Plans | null | undefined, k: 'FREE' | 'PREMIUM') => p?.plans.find((x) => x.plan === k);

export const BP_AI_FEATURES: [string, string][] = [
  ['꿈·희망 직업 → 자격증 추천 · 목표별 확장 로드맵', '기본 로드맵은 무료'],
  ['학습시간·진도·가벼운 테스트(5문항) → PLIT 도전 지표(추정)', '기본 추정은 무료'],
  ['같은 회차·같은 챌린지 내부 기록 익명 집계 비교 · 상세 경쟁 순위·분포', '부스터'],
  ['도전 지표·학습량 추세 · 확장 WIN/DRAW/LOSE (평균 대비 ±10%)', '부스터'],
  ['AI 결과 ↔ 캐릭터 XP · 부스터 일일 미션', '부스터'],
  ['챌린지 참여 · QUICK TEST · AI 학습전략 · CLEAR MODE', '부스터'],
];

export function BpCompareTable({ plans }: { plans: Plans | null | undefined }) {
  const f = planOf(plans, 'FREE'), b = planOf(plans, 'PREMIUM');
  const rows: [string, string, string][] = [
    ['이용방식', '무료 참여', '시험 회차별 1회 구매'],
    ['이용금액', f ? won(f.price) : '–', b ? `${won(b.price)} (부가세 포함)` : '–'],
    ['AI 로드맵', '기본 제공', '목표별 확장형'],
    ['실시간 스터디룸 · 커뮤니티', '이용 가능', '이용 가능'],
    ['학습시간/진도', '기본 기록', '상세 분석'],
    ['도전 지표(추정)·학습량 비교', '기본 추정·비교', '상세 비교·추세·경쟁 순위'],
    ['WIN/DRAW/LOSE', '기본 비교', '확장 비교·분석'],
    ['강아지/고양이 캐릭터', '기본 육성·진화', '추가 미션·성장 연출'],
    ['합격 인증 보상', f ? P(f.reward) : '–', b ? P(b.reward) : '–'],
  ];
  return (
    <div className="rf-table-wrap">
      <table className="bp-table">
        <thead><tr><th>구분</th><th>플릿런 · PLIT RUN</th><th>플릿 부스터 패스 · PLIT BOOSTER PASS</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r[0]}><th scope="row">{r[0]}</th><td>{r[1]}</td><td>{r[2]}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

export interface SummaryPass { id: string; offeringId: string; certName: string; round: string; expiresAt: string }
/** MY › 플릿 부스터 패스 (데모 BpMyPassesCard) */
export function MyPassesCard({ active, items }: { active: number; items: SummaryPass[] }) {
  return (
    <section className="bp-card bp-mt16" aria-label="내 플릿 부스터 패스">
      <div className="rf-row rf-between"><b className="bp-card-title">플릿 부스터 패스</b><RfPill tone={active ? 'clear' : 'mute'}>{`이용 중 ${active}개`}</RfPill></div>
      <ul className="bp-mini-list">
        {items.map((p) => <li key={p.id}><span>{`${p.certName} · ${p.round}`}</span><span className="rf-fine">{dotDate(p.expiresAt)}까지</span></li>)}
        {!active && <li><span className="rf-fine">보유한 이용권이 없어요. AI 기본 분석은 무료로 쓸 수 있어요.</span></li>}
      </ul>
      <div className="rf-row rf-mt12">
        <ButtonLink href="/my/passes" size="sm" variant="outline">이용권 · 결제 내역</ButtonLink>
        <ButtonLink href="/ai" size="sm" variant="ghost">AI 분석</ButtonLink>
      </div>
    </section>
  );
}

export const BpWdl = ({ r }: { r: string | null }) => (r ? <span className={cx('bp-wdl', r === 'WIN' ? 'is-win' : r === 'LOSE' ? 'is-lose' : 'is-draw')}>{r}</span> : <span className="rf-fine">비교 불가</span>);
export const signed = (v: number | null, unit = '') => (v == null ? '–' : `${v > 0 ? '+' : ''}${v}${unit}`);

export function BpBar({ label, me, avg, unit, max }: { label: string; me: number; avg: number; unit?: string; max?: number }) {
  const m = max || 100, pm = Math.max(2, Math.min(100, (me / m) * 100)), pa = Math.max(2, Math.min(100, (avg / m) * 100));
  return (
    <div className="bp-bar">
      <div className="bp-bar-top"><span>{label}</span><span className="rf-fine">{`나 ${me}${unit || ''} · 평균 ${avg}${unit || ''}`}</span></div>
      <div className="bp-bar-track"><i className="is-me" style={{ width: pm + '%' }} /></div>
      <div className="bp-bar-track is-thin"><i className="is-avg" style={{ width: pa + '%' }} /></div>
    </div>
  );
}
