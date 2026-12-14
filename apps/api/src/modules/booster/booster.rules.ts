/**
 * AI 부스터 분석 (데모 v3.0 BpAiPage) 순수 규칙.
 *  - 가벼운 테스트 5문항은 자가 점검이라 다른 참가자와 비교하지 않는다.
 *  - 비교값은 같은 회차·같은 챌린지 내부 집계만 쓰고, 표본이 최소 기준 미만이면 숨긴다 (임의 생성 금지).
 */
import { classifyWdl } from '../analytics/challenge-index';

export const BP_CHECKS: [string, string][] = [
  ['c1', '핵심 이론을 처음부터 끝까지 1회 이상 봤다'],
  ['c2', '최근 기출·모의 문제를 시간 맞춰 풀어봤다'],
  ['c3', '가장 약한 과목과 이유를 알고 있다'],
  ['c4', '시험일까지 주차별 공부 계획이 있다'],
  ['c5', '틀린 문제를 다시 확인하는 습관이 있다'],
];
export const BP_SCALE: [number, string][] = [[0, '아니요'], [1, '조금'], [2, '대체로'], [3, '확실히']];
export const BP_MISSIONS: [string, string][] = [
  ['m-weak', '취약 과목 20분 집중 복습'],
  ['m-retest', '가벼운 테스트 다시 풀고 비교하기'],
  ['m-share', '스터디룸에 오늘 목표 공유하기'],
];
export const QUIZ_SOURCE = '가벼운 테스트 5문항';

/** 자가 점검 점수 0~100 */
export const testScore = (answers: number[]) => Math.round((answers.reduce((a, v) => a + v, 0) / (BP_CHECKS.length * 3)) * 100);

/** 평균 대비 % (소수 1자리). 평균이 0 이하이거나 값이 없으면 null */
export const pctVs = (me: number | null, avg: number | null) => (me == null || avg == null || !(avg > 0) ? null : Math.round(((me - avg) / avg) * 1000) / 10);
export const wdlVs = (me: number | null, avg: number | null, winPct: number) => {
  const p = pctVs(me, avg);
  return p == null ? null : (classifyWdl(p, winPct) as 'WIN' | 'DRAW' | 'LOSE');
};

/** 최근 7일 일평균(분) 분포 — 20분 구간, 140분 이상은 한 칸 */
export const DIST_EDGES = [0, 20, 40, 60, 80, 100, 120, 140];
export function distribution(values: number[]) {
  const bins = DIST_EDGES.map((lo, i) => ({ lo, hi: i === DIST_EDGES.length - 1 ? null : DIST_EDGES[i + 1], count: 0 }));
  for (const v of values) bins[binOf(v)].count++;
  return bins;
}
export const binOf = (v: number) => {
  let i = 0;
  while (i < DIST_EDGES.length - 1 && v >= DIST_EDGES[i + 1]) i++;
  return i;
};

/** 목표별 확장 로드맵 4단계 (데모 phases 동일 비율) */
export function phases(subjects: string[], durationDays: number) {
  const weeks = Math.max(4, Math.ceil((durationDays || 56) / 7));
  const rows: [string, number, number, string][] = [
    ['기초 이론', 0, 0.35, subjects.slice(0, 2).join(' · ') || '핵심 이론'],
    ['과목 심화', 0.35, 0.65, subjects.slice(2).join(' · ') || '응용'],
    ['기출 집중', 0.65, 0.9, '기출·모의고사 회독'],
    ['최종 점검', 0.9, 1, '오답 · CLEAR MODE'],
  ];
  return { weeks, items: rows.map(([name, a, b, desc]) => ({ name, from: Math.floor(a * weeks) + 1, to: Math.max(Math.floor(a * weeks) + 1, Math.round(b * weeks)), flex: Math.max(1, Math.round((b - a) * 10)), desc })) };
}
