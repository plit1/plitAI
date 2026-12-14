/** 나의 시험정보 규칙 (데모 v3.0 exStages·exValidate·exPhase 와 같은 기준) */
export const EXAM_INFO_CONSENT_VERSION = 'EX-CONSENT-2026-12';
export const EXAM_NO_PURPOSE = 'exam-no';

export function examStages(cert: { id: string; qualType: string }) {
  if (cert.qualType === '국가기술') return [{ key: 'WRITTEN', label: '필기' }, { key: 'PRACTICAL', label: '실기' }];
  if (cert.id === 'realtor') return [{ key: 'FIRST', label: '1차' }, { key: 'SECOND', label: '2차' }];
  return [{ key: 'MAIN', label: '본시험' }];
}

export function validateExamNo(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  const v = String(raw ?? '').trim();
  if (!v) return { ok: false, error: '수험번호를 입력해주세요.' };
  if (/\s/.test(v)) return { ok: false, error: '수험번호는 공백 없이 입력해주세요.' };
  if (/^\d{6}-?[1-4]\d{6}$/.test(v)) return { ok: false, error: '주민등록번호는 입력하지 마세요. 수험표의 수험번호만 필요해요.' };
  if (!/^[0-9A-Za-z-]{4,20}$/.test(v)) return { ok: false, error: '영문·숫자·하이픈 4~20자로 입력해주세요.' };
  return { ok: true, value: v };
}

/** 공식 접수처: 시행기관으로 확인되는 대표 사이트만 */
export function officialSite(issuer: string) {
  if (/한국산업인력공단/.test(issuer)) return { label: 'Q-Net (한국산업인력공단)', url: 'https://www.q-net.or.kr' };
  if (/대한상공회의소/.test(issuer)) return { label: '대한상공회의소 자격평가사업단', url: 'https://license.korcham.net' };
  return null;
}

export type ExamPhase = 'APPLY_UNKNOWN' | 'BEFORE_APPLY' | 'APPLYING' | 'AFTER_APPLY' | 'D7' | 'AFTER_EXAM' | 'ANNOUNCE_DAY' | 'AFTER_ANNOUNCE';
/** d(x) = 오늘부터 x 까지 남은 일수 (KST) */
export function examPhase(s: { examIn: number | null; applyStartIn: number | null; applyEndIn: number | null; announceIn: number | null }): ExamPhase {
  if (s.examIn !== null && s.examIn <= 0) {
    if (s.announceIn === null || s.announceIn > 0) return 'AFTER_EXAM';
    return s.announceIn === 0 ? 'ANNOUNCE_DAY' : 'AFTER_ANNOUNCE';
  }
  if (s.examIn !== null && s.examIn <= 7) return 'D7';
  if (s.applyStartIn !== null && s.applyEndIn !== null) return s.applyStartIn > 0 ? 'BEFORE_APPLY' : s.applyEndIn >= 0 ? 'APPLYING' : 'AFTER_APPLY';
  return 'APPLY_UNKNOWN';
}

/**
 * 표시 상태 — 자동 합격 조회는 연동하지 않으므로(검증 방식 NONE) 시험 뒤에는 증빙 제출로 안내.
 * 마지막 단계만 합격 인증(PassVerification) 상태를 반영한다.
 */
export function examStatus(registered: boolean, final: boolean, phase: ExamPhase, verification: string | null) {
  if (!registered) return 'NOT_REGISTERED';
  if (final && verification) {
    if (verification === 'APPROVED') return 'VERIFIED_PASS';
    if (verification === 'FAILED') return 'VERIFIED_FAIL';
    return 'IN_REVIEW'; // REVIEWING · NEEDS_FIX · REJECTED → 합격 인증 화면에서 처리
  }
  if (phase === 'AFTER_EXAM') return 'WAITING_FOR_RESULT';
  if (phase === 'ANNOUNCE_DAY' || phase === 'AFTER_ANNOUNCE') return final ? 'EVIDENCE_REQUIRED' : 'WAITING_FOR_RESULT';
  return 'REGISTERED';
}
