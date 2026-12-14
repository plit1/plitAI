'use client';
/**
 * 내 자격증 찾기 v3.0 공통 부품 (데모 AF: AfVerifyBadge·AfEligBadge·AfCertDetail·AfResultCard·AfMyCard).
 * 추천 점수·설명은 서버(POST /finder/recommend)가 계산한다. 화면은 받은 값만 보여준다.
 */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/use-api';
import { ButtonLink, Button, cx } from './demo-ui';
import { CertIcon } from './cert-art';

export type WeightKey = 'interest' | 'goal' | 'major' | 'env' | 'region';
export interface Offering { id: string; round: string; status: string; durationDays: number }
export interface CertRecord {
  certId: string; name: string; field: string; qualificationType: string; qualificationGroup: string; issuer: string; officialUrl: string;
  verify: 'official' | 'check'; eligCode: string; eligText: string; passRule: string; difficulty: number; tagline: string; challengeType: string;
  jobs: string[]; majors: string[]; interestTags: string[]; envTags: string[]; startup: { industry: string; name: string } | null; offering: Offering | null; dataUpdatedAt: string;
}
export interface TopItem extends CertRecord { score: number; parts: Record<WeightKey, number>; eligWarn: boolean; reasons: string[]; prepNote: string | null }
export interface Options {
  interests: [string, string][]; goals: [string, string][]; majors: [string, string][]; edu: string[]; status: string[]; hours: [string, string][];
  period: [string, string][]; exp: string[]; mbti: string[]; regions: string[]; weightLabels: Record<WeightKey, string>; dreamExamples: string[]; dreamSupported: string[]; engine: string;
}

/** 전환 지표 (익명). 실패해도 화면 흐름은 막지 않는다 */
export function track(type: 'entry_ai' | 'entry_search' | 'detail' | 'challenge' | 'jobs' | 'startup', runId?: string, certId?: string) {
  api('/finder/events', { method: 'POST', json: { type, ...(runId ? { runId } : {}), ...(certId ? { certId } : {}) } }).catch(() => undefined);
}

export function VerifyBadge({ rec }: { rec: CertRecord }) {
  return rec.verify === 'official' ? <span className="af-badge af-b-ok">공식 출처 연결</span> : <span className="af-badge af-b-demo">공식 확인 필요</span>;
}
export function EligBadge({ rec, warn }: { rec: CertRecord; warn?: boolean }) {
  if (rec.eligCode === 'N') return null;
  return (
    <a href={rec.officialUrl} target="_blank" rel="noopener noreferrer" className={cx('af-badge', warn ? 'af-b-risk' : 'af-b-gold')}>
      {warn ? '응시자격 미충족 가능 · 공식 확인' : rec.eligCode === 'C' ? '교육 이수 필요 · 공식 확인' : '응시자격 확인 필요 · 공식 확인'}↗
    </a>
  );
}

export function CertDetail({ rec }: { rec: CertRecord }) {
  const rows: [string, string][] = [
    ['분류', rec.qualificationType], ['시행·발급', rec.issuer], ['합격 기준', rec.passRule], ['응시자격', rec.eligText],
    ['관련 직무', rec.jobs.join(' · ') || '—'], ['관련 창업 업종', rec.startup?.name ?? '연계 업종 없음'],
    ['대표 챌린지', rec.offering ? `${rec.offering.round} · ${rec.offering.durationDays}일 과정` : '개설된 챌린지 없음'],
    ['데이터 갱신', `${rec.dataUpdatedAt} 기준 · ${rec.verify === 'official' ? '시행기관 공식 사이트에서 최신 요건을 확인하세요' : '발급기관·등록번호 미확인'}`],
  ];
  return (
    <dl className="af-detail">
      {rows.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}
      <div className="af-detail-src">
        <dt>공식 확인</dt>
        <dd><a href={rec.officialUrl} target="_blank" rel="noopener noreferrer">{rec.verify === 'official' ? '시행기관 공식 사이트에서 최신 시험정보 확인 ↗' : '민간자격정보서비스(PQI)에서 등록 여부 확인 ↗'}</a></dd>
      </div>
    </dl>
  );
}

export function ResultCard({ i, row, runId, fav, onFav }: { i: number; row: TopItem; runId: string; fav: boolean | null; onFav: () => void }) {
  const [open, setOpen] = useState(false);
  const off = row.offering;
  const chTo = off ? (off.status === 'open' ? `/challenges/${off.id}/join` : `/challenges/${off.id}`) : '/open-run';
  return (
    <li className={cx('af-rcard', i === 0 && 'is-first')}>
      <div className="af-rhead">
        <span className="af-rank">{i + 1}</span>
        <CertIcon cert={{ id: row.certId, name: row.name, field: row.field }} size={44} />
        <div className="af-grow">
          <h3>{row.name}</h3>
          <div className="af-meta"><span className="af-badge af-b-cls">{row.qualificationType}</span><VerifyBadge rec={row} /><EligBadge rec={row} warn={row.eligWarn} /></div>
        </div>
        <div className="af-fit"><b>{Math.round(row.score)}</b><small>플릿 추천 적합도</small></div>
      </div>
      <ul className="af-reasons">{row.reasons.map((x, j) => <li key={j}>{x}</li>)}</ul>
      <p className="af-rel"><span>관련 직업 </span>{row.jobs.slice(0, 3).join(' · ') || '—'}{row.startup && <><span> · 창업 업종 </span>{row.startup.name}</>}</p>
      {row.prepNote && <p className="af-fine">{row.prepNote}</p>}
      <div className="af-actions">
        <button type="button" className="af-btn" aria-expanded={open} onClick={() => { if (!open) track('detail', runId, row.certId); setOpen(!open); }}>{open ? '접기' : '상세보기'}</button>
        <Link href={chTo} className="af-btn af-btn-p" onClick={() => track('challenge', runId, row.certId)}>{off ? '챌린지 찾기' : '챌린지 개설 요청'}</Link>
        <Link href={`/jobs/cert/${row.certId}`} className="af-btn" onClick={() => track('jobs', runId, row.certId)}>취업하기</Link>
        {row.startup
          ? <Link href={`/startup?industry=${row.startup.industry}`} className="af-btn" onClick={() => track('startup', runId, row.certId)}>창업하기</Link>
          : <span className="af-btn is-off" aria-disabled="true" title="창업 연계 업종이 지정되지 않은 자격증이에요">창업 연계 없음</span>}
        {fav !== null && <button type="button" className={cx('af-fav', fav && 'is-on')} aria-pressed={fav} aria-label={fav ? `${row.name} 관심 자격증 해제` : `${row.name} 관심 자격증 추가`} onClick={onFav}>{fav ? '♥' : '♡'}</button>}
      </div>
      {off && <Link href={`/ai?session=${off.id}`} className="af-link af-small">AI 부스터로 이 자격증 준비하기 ›</Link>}
      {open && <CertDetail rec={row} />}
    </li>
  );
}

/** 관심 자격증(로그인 회원) — 기존 즐겨찾기 API 사용 */
export function useFavorites() {
  const { me } = useAuth();
  const [ids, setIds] = useState<string[] | null>(null);
  useEffect(() => {
    if (!me) { setIds(null); return; }
    api<{ certId: string }[]>('/me/favorites').then((r) => setIds(r.map((x) => x.certId))).catch(() => setIds([]));
  }, [me]);
  const toggle = async (id: string) => {
    if (!ids) return;
    const on = !ids.includes(id);
    setIds(on ? [...ids, id] : ids.filter((x) => x !== id));
    try { await api(`/certifications/${id}/favorite`, { method: on ? 'PUT' : 'DELETE' }); } catch { setIds(ids); }
  };
  return { ids, toggle };
}

interface Saved { id: string; at: string; summary: string; top: { id: string; name: string; score: number; offeringId: string | null }[] }

/** 마이페이지 카드: 저장한 추천 결과·다시 검사·삭제 (데모 AfMyCard) */
export function FinderMyCard() {
  const { data, reload } = useApi<{ items: Saved[] }>('/me/finder/saved');
  const last = data?.items[0];
  const removeAll = async () => { if (!window.confirm('저장한 추천 결과를 모두 삭제할까요?')) return; await api('/me/finder/saved', { method: 'DELETE' }); reload(); };
  return (
    <section className="af-my" aria-labelledby="af-my-h">
      <div className="rf-sec-head"><h2 id="af-my-h" className="rf-h2">AI 자격증 추천</h2><ButtonLink href="/finder?mode=ai" size="sm" variant="ghost">재검사</ButtonLink></div>
      {last ? (
        <div className="af-my-box">
          <p className="af-fine">{new Date(last.at).toLocaleDateString('ko-KR')} 저장 · {last.summary}</p>
          <ol className="af-my-top">
            {last.top.slice(0, 5).map((t, i) => (
              <li key={t.id}><span className="af-rank af-rank-s">{i + 1}</span>{t.offeringId ? <Link href={`/challenges/${t.offeringId}`}>{t.name}</Link> : t.name}<small> 적합도 {Math.round(t.score)}</small></li>
            ))}
          </ol>
          <div className="af-row">
            <ButtonLink href="/finder?mode=ai&edit=goal" size="sm" variant="outline">목표 변경</ButtonLink>
            <ButtonLink href="/finder?mode=ai" size="sm" variant="outline">다시 검사</ButtonLink>
            <Button size="sm" variant="ghost" onClick={removeAll}>저장 결과 삭제</Button>
          </div>
        </div>
      ) : (
        <div className="af-my-box"><p>성향과 목표로 나에게 맞는 자격증 TOP 5를 찾아보세요.</p><ButtonLink href="/finder?mode=ai" size="sm">내 취향으로 자격증 찾기</ButtonLink></div>
      )}
    </section>
  );
}
