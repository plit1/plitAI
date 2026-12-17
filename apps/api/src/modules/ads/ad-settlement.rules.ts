/** 광고 정산 규칙 (순수 함수). 금액은 원 정수. */

/** CPA 단가는 공급가액(부가세 별도)으로 간주. 부가세 = 공급가액 × 10% 원 미만 절사 (세무 확인 전 잠정 — D-075) */
export function vatOnSupply(supply: number) {
  const vat = supply > 0 ? Math.floor(supply / 10) : 0;
  return { supply, vat, total: supply + vat };
}

/** 사업자등록번호 10자리 검증 (국세청 검증식) */
export function validBizNo(raw: string) {
  const d = raw.replace(/-/g, '');
  if (!/^\d{10}$/.test(d)) return false;
  const n = d.split('').map(Number);
  const w = [1, 3, 7, 1, 3, 7, 1, 3, 5];
  let sum = w.reduce((a, x, i) => a + x * n[i], 0);
  sum += Math.floor((n[8] * 5) / 10);
  return (10 - (sum % 10)) % 10 === n[9];
}
export const formatBizNo = (raw: string) => { const d = raw.replace(/-/g, ''); return `${d.slice(0, 3)}-${d.slice(3, 5)}-${d.slice(5)}`; };

/** KST 월(YYYY-MM)의 [시작, 끝) UTC 시각 */
export function monthRange(period: string) {
  const [y, m] = period.split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 1, 1) - 9 * 3600_000);
  const end = new Date(Date.UTC(y, m, 1) - 9 * 3600_000);
  return { start, end };
}
export const isPeriod = (p: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(p);

export interface EntryLike { id: string; type: string; amount: number }
export function sumEntries(entries: EntryLike[]) {
  const credits = entries.filter((e) => e.type === 'CREDIT'), revs = entries.filter((e) => e.type === 'REVERSAL');
  const creditAmount = credits.reduce((a, e) => a + e.amount, 0), reversalAmount = revs.reduce((a, e) => a + e.amount, 0);
  const v = vatOnSupply(creditAmount - reversalAmount);
  return { creditCount: credits.length, creditAmount, reversalCount: revs.length, reversalAmount, supplyAmount: v.supply, vatAmount: v.vat, totalAmount: v.total };
}
