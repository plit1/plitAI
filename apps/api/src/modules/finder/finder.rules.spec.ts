import raw from '../../data/certifications.raw.json';
import { Ctx, CertLite, logInput, matchDream, parseInterestTags, reasons, record, sanitize, score, searchBy, tagFor, W_DEFAULT } from './finder.rules';

type Row = [string, string, string, string, string, string, number, string, string];
const certs: CertLite[] = (raw as Row[]).map(([id, name, field, qualType, challengeType, issuer, difficulty, tagline, passRule]) => ({ id, name, field, qualType, challengeType, issuer, difficulty, tagline, passRule }));
const ctx = (o: Partial<Ctx> = {}): Ctx => ({
  certs, tag: (id) => tagFor(id), jobs: () => [], startup: (id) => (['nail', 'hair', 'skin', 'makeup', 'barista'].includes(id) ? { industry: 'X', name: '뷰티숍' } : null),
  regionJobs: () => 0, popularity: () => 0, offering: () => null, ...o,
});
const ids = new Set(certs.map((c) => c.id));
const inp = (o: object) => sanitize(o, ['경기', '서울'], ids);

describe('취향 추천 규칙 (데모 v3.0 af-rules-v1 이관)', () => {
  it('데모 시나리오 A · 뷰티 창업형 → 뷰티 자격이 상위, MBTI 는 점수에 영향 없음', () => {
    const a = inp({ mbti: 'ENFP', social: 'people', interests: { people: 3, beauty: 3 }, region: '경기', status: '구직자', goal: 'startup', hours: 'h2', period: 'p3' });
    const r = score(a, W_DEFAULT, ctx());
    expect(r.top).toHaveLength(5);
    expect(r.top.slice(0, 3).every((x) => ['hair', 'nail', 'skin', 'makeup', 'personal-color', 'barber'].includes(x.id))).toBe(true);
    const noMbti = score({ ...a, mbti: '' }, W_DEFAULT, ctx());
    expect(noMbti.top.map((x) => [x.id, x.score])).toEqual(r.top.map((x) => [x.id, x.score]));
  });

  it('데모 시나리오 B · IT 취업형 → IT 자격 상위, 가중치는 답한 항목끼리 정규화', () => {
    const b = inp({ mbti: 'ISTJ', social: 'solo', variety: 'routine', interests: { it: 3, office: 1 }, majors: ['cs'], goal: 'job', eligOk: 'yes' });
    const r = score(b, W_DEFAULT, ctx());
    expect(r.top.slice(0, 3).map((x) => x.id).some((id) => ['engineer-info', 'sqld', 'adsp', 'computer-1'].includes(id))).toBe(true);
    const sum = Object.values(r.eff).reduce((a, x) => a + x, 0);
    expect(sum).toBeCloseTo(1, 6);
    expect(r.eff.region).toBe(0); // 지역 미응답 → 0, 나머지에 재분배
    expect(r.eff.interest).toBeCloseTo(35 / 90, 6);
  });

  it('입력이 없으면 입문 난이도·실제 참여 인원 기준 (starter)', () => {
    const r = score(inp({}), W_DEFAULT, ctx({ popularity: (id) => (id === 'computer-2' ? 10 : 0) }));
    expect(r.starter).toBe(true);
    expect(r.top.every((x) => certs.find((c) => c.id === x.id)!.difficulty <= 2)).toBe(true);
  });

  it('응시자격 "아니요" → 기사·산업기사는 제외하지 않고 0.85 배 + 경고', () => {
    const base = inp({ interests: { tech: 3 } }), no = inp({ interests: { tech: 3 }, eligOk: 'no' });
    const s1 = score(base, W_DEFAULT, ctx()).rows.find((x) => x.id === 'industrial-safety')!;
    const s2 = score(no, W_DEFAULT, ctx()).rows.find((x) => x.id === 'industrial-safety')!;
    expect(s2.score).toBeCloseTo(Math.round(s1.score * 0.85 * 10) / 10, 0);
    expect(s2.meta.eligWarn).toBe(true);
  });

  it('보유 자격증은 추천에서 빠지고, 같은 분야면 전공 점수 0.5', () => {
    const r = score(inp({ majors: ['lang'], held: ['industrial-safety'] }), W_DEFAULT, ctx());
    expect(r.rows.some((x) => x.id === 'industrial-safety')).toBe(false);
    expect(r.rows.find((x) => x.id === 'electric')!.meta.heldRel).toBe(true);
  });

  it('허용되지 않은 값·없는 자격증은 버린다', () => {
    const s = inp({ mbti: 'XXXX', interests: { it: 9, hack: 3, beauty: 2 }, region: '화성', majors: ['cs', 'nope'], held: ['nope'], goal: 'rich' });
    expect(s).toMatchObject({ mbti: '', interests: { beauty: 2 }, region: '', majors: ['cs'], held: [], goal: '' });
  });

  it('설명은 후보 레코드 근거만 쓰고 최대 3개 · 로그 입력에는 MBTI·지역명이 없다', () => {
    const a = inp({ mbti: 'ENFP', interests: { beauty: 3 }, goal: 'startup', region: '경기' });
    const r = score(a, W_DEFAULT, ctx());
    const row = r.top[0], rec = record(certs.find((c) => c.id === row.id)!, ctx());
    const rs = reasons(row, a, r, rec);
    expect(rs.length).toBeGreaterThan(0);
    expect(rs.length).toBeLessThanOrEqual(3);
    expect(rs.join(' ')).toContain('뷰티·패션');
    const log = JSON.stringify(logInput(a));
    expect(log).not.toContain('ENFP');
    expect(log).not.toContain('경기');
  });

  it('관리자 태그 수정: 알 수 없는 태그 제외 · 0~1 로 자름', () => {
    expect(parseInterestTags('it:1.5, hack:1, office:.4, beauty')).toEqual({ it: 1, office: 0.4, beauty: 1 });
  });

  it('꿈으로 찾기: 키워드 매칭 → 3단계 로드맵, 없는 분야는 null', () => {
    expect(matchDream('카페를 창업하고 싶어요')?.title).toBe('카페 창업');
    expect(matchDream('네일숍 하고 싶어요')?.steps[0].certId).toBe('nail');
    expect(matchDream('우주비행사')).toBeNull();
  });

  it('직접 검색: 자격증명 > 직무명 > 창업 업종 > 시행기관', () => {
    const c = certs.find((x) => x.id === 'barista')!;
    expect(searchBy(c, '바리스타', ctx())).toBe('자격증명');
    expect(searchBy(c, '뷰티숍', ctx())).toBe('창업 업종');
    expect(searchBy(certs.find((x) => x.id === 'electric')!, '전기 설비', ctx({ jobs: () => ['전기설비'] }))).toBe('직업·직무명');
  });
});
