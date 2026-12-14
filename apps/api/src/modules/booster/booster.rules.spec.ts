import { binOf, distribution, pctVs, phases, testScore, wdlVs } from './booster.rules';
import { longestRun } from './my-summary.service';

describe('AI 부스터 규칙', () => {
  it('자가 점검 점수 0~100', () => {
    expect(testScore([0, 0, 0, 0, 0])).toBe(0);
    expect(testScore([3, 3, 3, 3, 3])).toBe(100);
    expect(testScore([3, 2, 2, 1, 3])).toBe(73);
  });
  it('평균 대비 %·WIN/DRAW/LOSE (±10%)', () => {
    expect(pctVs(66, 60)).toBe(10);
    expect(wdlVs(66, 60, 10)).toBe('DRAW');
    expect(wdlVs(67, 60, 10)).toBe('WIN');
    expect(wdlVs(50, 60, 10)).toBe('LOSE');
    expect(wdlVs(50, 0, 10)).toBeNull();
    expect(wdlVs(null, 60, 10)).toBeNull();
  });
  it('분포 구간·내 위치', () => {
    const d = distribution([0, 19, 20, 60, 61, 139, 140, 500]);
    expect(d.map((b) => b.count)).toEqual([2, 1, 0, 2, 0, 0, 1, 2]);
    expect(d[7]).toMatchObject({ lo: 140, hi: null });
    expect(binOf(75)).toBe(3);
  });
  it('확장 로드맵 4단계 주차', () => {
    const p = phases(['a', 'b', 'c'], 56);
    expect(p.weeks).toBe(8);
    expect(p.items.map((x) => [x.from, x.to])).toEqual([[1, 3], [3, 5], [6, 7], [8, 8]]);
    expect(p.items[1].desc).toBe('c');
  });
  it('최장 연속 학습일', () => {
    expect(longestRun([])).toBe(0);
    expect(longestRun(['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-05', '2026-12-06'])).toBe(3);
  });
});
