/**
 * 내 자격증 찾기 · 취향 추천 규칙 (데모 v3.0 AF af-rules-v1 이관) — 순수 함수.
 * - 1계층: 규칙 기반 점수(가중치 정규화, 미응답 항목은 나머지에 재분배)
 * - 2계층: 후보 DB 태그만 근거로 한 템플릿 설명 (외부 AI 미사용)
 * 점수는 PLIT 내부 매칭 결과이며 실제 합격률·직업 적성검사 결과가 아니다.
 * MBTI 는 설명 참고용으로만 받고 점수·제외 기준으로 쓰지 않는다.
 */
import data from '../../data/demo-finder.json';

export const ENGINE = 'af-rules-v1';
export const SEED_DATE: string = data.seedDate;
export const INTERESTS = data.interests as [string, string][];
export const INT = Object.fromEntries(INTERESTS) as Record<string, string>;
export const GOALS = data.goals as [string, string][];
export const GOAL = Object.fromEntries(GOALS) as Record<string, string>;
export const MAJORS = data.majors as [string, string][];
export const MAJOR = Object.fromEntries(MAJORS) as Record<string, string>;
export const EDU: string[] = data.edu;
export const STATUS: string[] = data.status;
export const HOURS = data.hours as [string, string, number][];
export const PERIOD = data.period as [string, string, number][];
export const EXP: string[] = data.exp;
export const MBTI: string[] = data.mbti;
export const SOURCES = data.sources as { id: string; name: string; url: string; scope: string }[];
export const DREAM_EXAMPLES: string[] = data.dreamExamples;
export const SOCIAL: Record<string, string> = { people: '사람과 소통하는 일', solo: '혼자 집중하는 일' };
export const VARIETY: Record<string, string> = { routine: '체계적인 반복 업무', variety: '다양한 변화가 있는 업무' };

export type WeightKey = 'interest' | 'goal' | 'major' | 'env' | 'region';
export const W_KEYS: WeightKey[] = ['interest', 'goal', 'major', 'env', 'region'];
export const W_DEFAULT: Record<WeightKey, number> = { interest: 35, goal: 25, major: 15, env: 15, region: 10 };
export const W_LABEL: Record<WeightKey, string> = {
  interest: '관심사·선호 활동', goal: '취업·창업 목표', major: '전공·기초 지식', env: '선호 업무환경', region: '지역의 관련 기회',
};

export interface Tag { i: Record<string, number>; soc: number; vari: number; g: Record<string, number>; majors: string[]; elig: string }
const TAGS = data.tags as unknown as Record<string, Tag>;
const NEUTRAL: Tag = { i: {}, soc: 0, vari: 0, g: { job: 0.5, change: 0.5, startup: 0.2, self: 0.5, explore: 0.5 }, majors: [], elig: 'N' };
const COURSE = data.course as Record<string, string>;
const ELIG_TEXT = data.eligText as Record<string, string>;
const ISSUER_URL = data.issuerUrl as Record<string, string>;
const PQI: string = data.pqi;

/** 관리자 태그 수정분을 기본 태그에 덮어쓴다 (관심사 태그만 수정 가능) */
export function tagFor(certId: string, override?: Record<string, number> | null): Tag {
  const base = TAGS[certId] ?? NEUTRAL;
  return override ? { ...base, i: override } : base;
}

/** "it:0.8, office:.4" → { it: 0.8, office: 0.4 } (알 수 없는 태그 제외, 0~1 로 자름) */
export function parseInterestTags(text: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of text.split(',').map((x) => x.trim()).filter(Boolean)) {
    const [a, b] = p.split(':').map((x) => x.trim());
    if (!INT[a]) continue;
    const v = b === undefined || b === '' ? 1 : Number(b);
    out[a] = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
  }
  return out;
}

export function qualClass(qualType: string) {
  const m: Record<string, [string, string]> = {
    국가기술: ['국가기술자격', '국가'], 국가전문: ['국가전문자격', '국가'], 국가자격: ['국가자격', '국가'], '국가공인 민간': ['국가공인 민간자격', '민간'],
    민간: ['등록 민간자격', '민간'], 어학: ['어학 시험', '어학'], 국가공인: ['공공기관 시행 검정', '국가'],
  };
  const [label, group] = m[qualType] ?? [qualType, '기타'];
  return { label, group };
}

export interface CertLite { id: string; name: string; field: string; qualType: string; issuer: string; difficulty: number; tagline: string; passRule: string; challengeType: string }
export interface Offering { id: string; round: string; status: string; durationDays: number }
export interface Ctx {
  certs: CertLite[];
  tag: (id: string) => Tag;
  jobs: (id: string) => string[];
  startup: (id: string) => { industry: string; name: string } | null;
  regionJobs: (id: string, sido: string) => number;
  popularity: (id: string) => number;
  offering: (id: string) => Offering | null;
}

/** 자격증 레코드: 원본 + 공식 출처 + 추천 태그 + 서비스 연계 */
export function record(c: CertLite, ctx: Ctx) {
  const t = ctx.tag(c.id), cls = qualClass(c.qualType), su = ctx.startup(c.id), priv = c.qualType === '민간';
  return {
    certId: c.id, name: c.name, field: c.field, qualificationType: cls.label, qualificationGroup: cls.group, issuer: c.issuer,
    officialUrl: priv ? PQI : ISSUER_URL[c.issuer] ?? PQI,
    verify: (priv ? 'check' : 'official') as 'check' | 'official',
    eligCode: t.elig,
    eligText: t.elig === 'C' ? COURSE[c.id] ?? '교육과정 이수 필요' : ELIG_TEXT[t.elig],
    passRule: c.passRule, difficulty: c.difficulty, tagline: c.tagline, challengeType: c.challengeType,
    jobs: ctx.jobs(c.id), majors: t.majors, interestTags: Object.keys(t.i),
    envTags: [t.soc >= 0.4 ? '소통형' : t.soc <= -0.4 ? '집중형' : '혼합형', t.vari >= 0.4 ? '변화형' : t.vari <= -0.4 ? '체계형' : '균형형'],
    startup: su, offering: ctx.offering(c.id), dataUpdatedAt: SEED_DATE,
  };
}
export type CertRecord = ReturnType<typeof record>;

export interface Input {
  mbti?: string; social?: string; variety?: string; interests?: Record<string, number>; region?: string; edu?: string;
  majors?: string[]; status?: string; held?: string[]; goal?: string; hours?: string; period?: string; exp?: string; eligOk?: string;
}

/** 허용 값만 남긴다 (서버에서 다시 검증) */
export function sanitize(inp: Input, regions: string[], certIds: Set<string>): Required<Input> {
  const pick = (v: unknown, ok: readonly string[]) => (typeof v === 'string' && ok.includes(v) ? v : '');
  const interests: Record<string, number> = {};
  for (const [k, v] of Object.entries(inp.interests ?? {}).slice(0, 12)) if (INT[k] && [1, 2, 3].includes(Number(v))) interests[k] = Number(v);
  return {
    mbti: pick(inp.mbti, MBTI), social: pick(inp.social, ['people', 'solo', 'any']), variety: pick(inp.variety, ['routine', 'variety', 'any']),
    interests, region: pick(inp.region, regions), edu: pick(inp.edu, EDU),
    majors: [...new Set((inp.majors ?? []).filter((m) => MAJOR[m]))].slice(0, 12), status: pick(inp.status, STATUS),
    held: [...new Set((inp.held ?? []).filter((h) => certIds.has(h)))].slice(0, 20), goal: pick(inp.goal, GOALS.map((g) => g[0])),
    hours: pick(inp.hours, HOURS.map((h) => h[0])), period: pick(inp.period, PERIOD.map((p) => p[0])), exp: pick(inp.exp, EXP),
    eligOk: pick(inp.eligOk, ['yes', 'unknown', 'no']),
  };
}

export function answered(inp: Required<Input>): Record<WeightKey, boolean> {
  return {
    interest: Object.keys(inp.interests).length > 0, goal: !!inp.goal, major: inp.majors.length > 0,
    env: (!!inp.social && inp.social !== 'any') || (!!inp.variety && inp.variety !== 'any'), region: !!inp.region,
  };
}

export interface Row { id: string; score: number; parts: Record<WeightKey, number>; meta: { hit?: string[]; major?: string[]; heldRel?: boolean; jobsN?: number; eligWarn?: boolean } }
export interface ScoreResult { rows: Row[]; top: Row[]; eff: Record<WeightKey, number>; ans: Record<WeightKey, boolean>; starter: boolean; noMatch: string[]; engine: string }

const EMPTY: Required<Input> = { mbti: '', social: '', variety: '', interests: {}, region: '', edu: '', majors: [], status: '', held: [], goal: '', hours: '', period: '', exp: '', eligOk: '' };

export function score(inp: Required<Input>, weights: Record<WeightKey, number>, ctx: Ctx): ScoreResult {
  const ans = answered(inp);
  const w = (k: WeightKey) => Math.max(0, Number(weights[k]) || 0);
  const tot = W_KEYS.reduce((a, k) => a + (ans[k] ? w(k) : 0), 0);
  const eff = Object.fromEntries(W_KEYS.map((k) => [k, ans[k] && tot > 0 ? w(k) / tot : 0])) as Record<WeightKey, number>;
  const starter = tot === 0;
  const maxPop = Math.max(1, ...ctx.certs.map((c) => ctx.popularity(c.id)));
  const field = new Map(ctx.certs.map((c) => [c.id, c.field]));
  const rows: Row[] = ctx.certs.filter((c) => !inp.held.includes(c.id)).map((c) => {
    const t = ctx.tag(c.id), p: Record<WeightKey, number> = { interest: 0, goal: 0, major: 0, env: 0, region: 0 }, meta: Row['meta'] = {};
    if (ans.interest) {
      let num = 0, den = 0, mx = 0;
      const hit: [string, number][] = [];
      for (const [tg, lv] of Object.entries(inp.interests)) {
        const v = t.i[tg] ?? 0;
        num += lv * v; den += lv; mx = Math.max(mx, v * (lv / 3));
        if (v >= 0.5) hit.push([tg, v * lv]);
      }
      p.interest = den ? 0.6 * (num / den) + 0.4 * mx : 0;
      meta.hit = hit.sort((a, b) => b[1] - a[1]).map((h) => h[0]);
    }
    if (ans.goal) p.goal = t.g[inp.goal] ?? 0;
    if (ans.major) {
      const mh = inp.majors.filter((m) => t.majors.includes(m));
      p.major = mh.length ? 1 : 0;
      meta.major = mh;
      if (!mh.length && inp.held.some((h) => field.get(h) === c.field)) { p.major = 0.5; meta.heldRel = true; }
    }
    if (ans.env) {
      const parts: number[] = [];
      if (inp.social && inp.social !== 'any') parts.push((1 + (inp.social === 'people' ? 1 : -1) * t.soc) / 2);
      if (inp.variety && inp.variety !== 'any') parts.push((1 + (inp.variety === 'variety' ? 1 : -1) * t.vari) / 2);
      p.env = parts.reduce((a, b) => a + b, 0) / parts.length;
    }
    if (ans.region) {
      const n = ctx.regionJobs(c.id, inp.region);
      meta.jobsN = n;
      p.region = Math.min(1, 0.2 + 0.5 * Math.min(1, n / 2) + (inp.goal === 'startup' && ctx.startup(c.id) ? 0.3 : 0));
    }
    let raw = starter
      ? ((5 - c.difficulty) / 4) * 0.6 + (ctx.popularity(c.id) / maxPop) * 0.4
      : W_KEYS.reduce((a, k) => a + eff[k] * p[k], 0);
    if (inp.eligOk === 'no' && (t.elig === 'R4' || t.elig === 'R2')) { raw *= 0.85; meta.eligWarn = true; }
    return { id: c.id, score: Math.round(raw * 1000) / 10, parts: p, meta };
  });
  rows.sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
  const noMatch = ans.interest ? Object.keys(inp.interests).filter((tg) => !ctx.certs.some((c) => (ctx.tag(c.id).i[tg] ?? 0) >= 0.5)) : [];
  if (!starter && (!rows.length || rows[0].score <= 0)) {
    return { ...score({ ...EMPTY, held: inp.held, eligOk: inp.eligOk }, weights, ctx), noMatch };
  }
  return { rows, top: rows.slice(0, 5), eff, ans, starter, noMatch, engine: ENGINE };
}

/** 2계층: 후보 레코드 태그만 근거로 한 기본 설명 (최대 3개) */
export function reasons(row: Row, inp: Required<Input>, res: ScoreResult, rec: CertRecord): string[] {
  const p = row.parts, e = res.eff, m = row.meta, cand: [number, string][] = [];
  if (e.interest && m.hit?.length) cand.push([e.interest * p.interest, `고른 관심사 ${m.hit.slice(0, 2).map((x) => `「${INT[x]}」`).join(' ')}에 직접 연결돼요 · ${rec.tagline}`]);
  if (e.goal && p.goal >= 0.6) {
    if (inp.goal === 'startup' && rec.startup) cand.push([e.goal * p.goal + 0.01, `창업 목표: 창업하기 탭의 「${rec.startup.name}」 업종 정보와 이어져요`]);
    else if ((inp.goal === 'job' || inp.goal === 'change') && rec.jobs.length) cand.push([e.goal * p.goal, `${GOAL[inp.goal]} 목표: ${rec.jobs.slice(0, 2).join('·')} 직무와 연결돼요`]);
    else cand.push([e.goal * p.goal, `${GOAL[inp.goal]} 목표에 활용도가 높은 자격으로 분류돼 있어요`]);
  }
  if (e.major && p.major > 0) cand.push([e.major * p.major, m.heldRel ? '보유 자격증과 같은 분야라 기초 지식을 살릴 수 있어요' : `${(m.major ?? []).map((x) => MAJOR[x]).join('·')} 전공·배경과 맞닿아 있어요`]);
  if (e.env && p.env >= 0.6) {
    const lb = [inp.social && inp.social !== 'any' ? SOCIAL[inp.social] : null, inp.variety && inp.variety !== 'any' ? VARIETY[inp.variety] : null].filter(Boolean).join(' · ');
    cand.push([e.env * p.env, `선호하는 업무 방식(${lb})과 잘 맞는 편이에요`]);
  }
  if (e.region && (m.jobsN ?? 0) > 0) cand.push([e.region * p.region, `${inp.region} 지역 관련 공고 ${m.jobsN}건을 취업하기에서 볼 수 있어요`]);
  const out = cand.sort((a, b) => b[0] - a[0]).slice(0, 3).map((c) => c[1]);
  if (res.starter) out.push(`입문 난이도 ${rec.difficulty}단계 · 처음 도전하기 좋은 자격이에요`, rec.tagline);
  if (out.length < 2) out.push(rec.tagline);
  return [...new Set(out)].slice(0, 3);
}

/** 준비 조건 메모 (PLIT 내부 가정: 난이도 1단계당 약 15시간) */
export function prepNote(rec: CertRecord, inp: Required<Input>): string | null {
  if (!rec.offering || !inp.hours) return null;
  const h = HOURS.find((x) => x[0] === inp.hours)?.[2] ?? 0, wk = PERIOD.find((x) => x[0] === inp.period)?.[2];
  if (wk !== undefined && h * wk < rec.difficulty * 15) return '준비 조건 메모 · 입력한 학습 시간 기준으로는 기간이 빠듯할 수 있어요(PLIT 내부 가정치)';
  return `준비 조건 메모 · 대표 챌린지 기간 ${rec.offering.durationDays}일`;
}

export function summary(inp: Required<Input>): string {
  return [
    inp.mbti ? `MBTI ${inp.mbti}` : null,
    ...Object.entries(inp.interests).map(([t, l]) => `${INT[t]}(${l})`),
    inp.goal ? GOAL[inp.goal] : null, ...inp.majors.map((x) => MAJOR[x]), inp.region || null, inp.status || null,
  ].filter(Boolean).join(' · ') || '입력 없음';
}

/** 로그용 입력: 개인 입력(MBTI·지역명·학력·상태·보유 자격)은 남기지 않는다 */
export function logInput(inp: Required<Input>) {
  return { interests: inp.interests, goal: inp.goal, majors: inp.majors, social: inp.social, variety: inp.variety, eligOk: inp.eligOk, region: !!inp.region };
}

// ───────── 꿈으로 찾기 (직업·하고 싶은 일 → 3단계 로드맵, 규칙 기반 예시) ─────────
export interface DreamRule { fieldId: string; title: string; keywords: string[]; steps: { stage: string; certId: string; reason: string; need: string; use: string }[] }
export const DREAM_RULES = data.dreamRules as DreamRule[];
export const STAGE_LABEL: Record<string, string> = { 'FIRST CHALLENGE': '첫 도전', 'SKILL EXPANSION': '역량 확장', CAREER: '커리어 확장' };

export function matchDream(q: string): DreamRule | null {
  const t = q.trim().toLowerCase();
  if (!t) return null;
  let best: { rule: DreamRule; score: number } | null = null;
  for (const r of DREAM_RULES) {
    const s = r.keywords.reduce((a, k) => (t.includes(k.toLowerCase()) ? a + k.length : a), 0) + (t.includes(r.title.toLowerCase()) ? 10 : 0);
    if (s > 0 && (!best || s > best.score)) best = { rule: r, score: s };
  }
  return best?.rule ?? null;
}

// ───────── 직접 검색 (자격증명·직업명·창업 업종·시행기관) ─────────
const norm = (x: string) => String(x || '').toLowerCase().replace(/[\s()·]/g, '');
export function searchBy(c: CertLite, q: string, ctx: Ctx): string | null {
  const n = norm(q);
  if (!n) return null;
  if (norm(c.name).includes(n)) return '자격증명';
  if (ctx.jobs(c.id).some((j) => { const nj = norm(j); return nj && (nj.includes(n) || n.includes(nj)); })) return '직업·직무명';
  const su = ctx.startup(c.id);
  if (su && norm(su.name).includes(n)) return '창업 업종';
  if (norm(c.issuer).includes(n)) return '시행기관';
  return null;
}
