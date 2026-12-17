import { formatBizNo, monthRange, sumEntries, validBizNo, vatOnSupply } from './ad-settlement.rules';

describe('광고 정산 규칙', () => {
  it('부가세: 공급가액 10% 절사, 0 이하이면 0', () => {
    expect(vatOnSupply(30000)).toEqual({ supply: 30000, vat: 3000, total: 33000 });
    expect(vatOnSupply(15005)).toEqual({ supply: 15005, vat: 1500, total: 16505 });
    expect(vatOnSupply(-20000)).toEqual({ supply: -20000, vat: 0, total: -20000 });
  });
  it('사업자등록번호 검증식', () => {
    expect(validBizNo('123-45-67891')).toBe(true);
    expect(validBizNo('1234567891')).toBe(true);
    expect(validBizNo('123-45-67892')).toBe(false);
    expect(validBizNo('12345')).toBe(false);
    expect(formatBizNo('1234567891')).toBe('123-45-67891');
  });
  it('KST 월 범위', () => {
    const r = monthRange('2026-12');
    expect(r.start.toISOString()).toBe('2026-11-30T15:00:00.000Z');
    expect(r.end.toISOString()).toBe('2026-12-31T15:00:00.000Z');
  });
  it('원장 합산: 인정 − 취소', () => {
    expect(sumEntries([{ id: 'a', type: 'CREDIT', amount: 30000 }, { id: 'b', type: 'CREDIT', amount: 30000 }, { id: 'c', type: 'REVERSAL', amount: 30000 }]))
      .toEqual({ creditCount: 2, creditAmount: 60000, reversalCount: 1, reversalAmount: 30000, supplyAmount: 30000, vatAmount: 3000, totalAmount: 33000 });
  });
});
