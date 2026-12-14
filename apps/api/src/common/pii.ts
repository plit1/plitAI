import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'crypto';
import { masterKey } from './totp';

/**
 * 개인정보 필드 암호화 (AES-256-GCM). 키는 MFA_ENC_KEY 에서 용도별로 HKDF 파생 — 새 비밀값 없이 용도 분리.
 * 형식: p1:<iv>:<tag>:<cipher> (base64)
 */
const derived = new Map<string, Buffer>();
function keyFor(purpose: string) {
  let k = derived.get(purpose);
  if (!k) { k = Buffer.from(hkdfSync('sha256', masterKey(), Buffer.from('plit-pii'), Buffer.from(`plit:${purpose}`), 32)); derived.set(purpose, k); }
  return k;
}
export function sealPii(purpose: string, plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', keyFor(purpose), iv);
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return `p1:${iv.toString('base64')}:${c.getAuthTag().toString('base64')}:${enc.toString('base64')}`;
}
export function openPii(purpose: string, sealed: string) {
  const [v, iv, tag, enc] = sealed.split(':');
  if (v !== 'p1') throw new Error('unknown pii format');
  const d = createDecipheriv('aes-256-gcm', keyFor(purpose), Buffer.from(iv, 'base64'));
  d.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(enc, 'base64')), d.final()]).toString('utf8');
}
/** 앞 2자리 + • + 뒤 2자리 (데모 exMask) */
export const maskTail = (v: string) => (v.length <= 4 ? '•'.repeat(v.length) : v.slice(0, 2) + '•'.repeat(v.length - 4) + v.slice(-2));
