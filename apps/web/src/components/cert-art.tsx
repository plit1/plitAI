/**
 * 자격증 사진 — 데모 v3.0 의 Cu(사진/분야 그림)·Mu(분야 아이콘) 와 같다.
 * 사진: public/photos/<자격증 ID>.webp (출처: public/photos/CREDITS.json). 사진이 없으면 분야 색과 아이콘으로 그린 그림을 보여준다.
 */
import { BookOpen, Briefcase, Coffee, Flower2, HardHat, HeartPulse, Languages, Laptop, Scissors, type LucideIcon } from 'lucide-react';

export interface FieldArt { bg: string; fg: string; accent: string; icon: LucideIcon }
/** 분야 색: 브랜드 blue · aqua 두 계열을 번갈아 쓴다 (D-070). 값은 브랜드 토큰(CSS 변수) */
export const FIELD_ART: Record<string, FieldArt> = {
  care: { bg: 'var(--plit-blue-50)', fg: 'var(--plit-blue-500)', accent: 'var(--plit-blue-100)', icon: HeartPulse },
  beauty: { bg: 'var(--plit-aqua-50)', fg: 'var(--plit-aqua-800)', accent: 'var(--plit-aqua-200)', icon: Scissors },
  food: { bg: 'var(--plit-blue-50)', fg: 'var(--plit-blue-500)', accent: 'var(--plit-blue-100)', icon: Coffee },
  life: { bg: 'var(--plit-aqua-50)', fg: 'var(--plit-aqua-800)', accent: 'var(--plit-aqua-200)', icon: Flower2 },
  office: { bg: 'var(--plit-blue-50)', fg: 'var(--plit-blue-500)', accent: 'var(--plit-blue-100)', icon: Laptop },
  edu: { bg: 'var(--plit-aqua-50)', fg: 'var(--plit-aqua-800)', accent: 'var(--plit-aqua-200)', icon: BookOpen },
  biz: { bg: 'var(--plit-blue-50)', fg: 'var(--plit-blue-500)', accent: 'var(--plit-blue-100)', icon: Briefcase },
  lang: { bg: 'var(--plit-aqua-50)', fg: 'var(--plit-aqua-800)', accent: 'var(--plit-aqua-200)', icon: Languages },
};
const art = (field: string) => FIELD_ART[field] ?? FIELD_ART.biz;

/** public/photos 에 있는 자격증 사진 (데모와 같은 50장) */
export const CERT_PHOTOS = new Set([
  'account-1', 'adsp', 'after-school', 'barber', 'barista', 'bartender', 'bread', 'calligraphy', 'caregiver', 'childcare',
  'computer-1', 'computer-2', 'construction-safety', 'counselor', 'distribution', 'electric', 'engineer-info', 'florist', 'gtq', 'hair',
  'hazmat', 'hospital-coord', 'industrial-hygiene', 'industrial-safety', 'jlpt', 'korean-cook', 'korean-history', 'korean-teacher', 'leather', 'logistics',
  'makeup', 'nail', 'nurse-aide', 'opic', 'organizer', 'pastry', 'personal-color', 'reading-guide', 'realtor', 'rice-cake',
  'skin', 'social-worker', 'sports-2', 'sqld', 'tax-2', 'toeic', 'toeic-speaking', 'wallpaper', 'western-cook', 'word',
]);

interface CertLike { id: string; name: string; field: string }
const iconFor = (c: CertLike) => (c.id.includes('safety') || c.id === 'hazmat' || c.id === 'industrial-hygiene' ? HardHat : art(c.field).icon);
const hash = (s: string) => { let t = 0; for (let n = 0; n < s.length; n++) t = (t * 31 + s.charCodeAt(n)) >>> 0; return t; };
const cx = (...a: (string | false | undefined)[]) => a.filter(Boolean).join(' ');

export function CertPhoto({ cert, className, big, alt }: { cert: CertLike; className?: string; big?: boolean; alt?: string }) {
  const label = alt ?? `${cert.name} 관련 이미지`;
  if (CERT_PHOTOS.has(cert.id)) {
    return (
      <div className={cx('relative overflow-hidden bg-ink/10', className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/photos/${cert.id}.webp`} alt={label} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      </div>
    );
  }
  const a = art(cert.field), Icon = iconFor(cert), o = hash(cert.id), rot = (o % 40) - 20, l = 60 + (o % 120), u = 30 + ((o >> 3) % 60);
  return (
    <div className={cx('relative overflow-hidden', className)} style={{ background: a.bg }} role="img" aria-label={label}>
      <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
        <circle cx={l + 120} cy={u + 40} r="96" fill={a.accent} opacity="0.7" />
        <rect x={l - 70} y={u + 70} width="150" height="150" rx="28" fill={a.accent} opacity="0.45" transform={`rotate(${rot} ${l} ${u + 140})`} />
        <path d={`M0 ${150 + (o % 30)} Q 160 ${110 + (o % 40)} 320 ${160 + ((o >> 2) % 30)} L320 200 L0 200 Z`} fill={a.fg} opacity="0.08" />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center"><Icon size={big ? 92 : 56} strokeWidth={1.4} color={a.fg} aria-hidden /></div>
    </div>
  );
}

export function CertIcon({ cert, size = 44 }: { cert: CertLike; size?: number }) {
  const a = art(cert.field), Icon = iconFor(cert);
  return (
    <span className="flex shrink-0 items-center justify-center rounded-xl" style={{ width: size, height: size, background: a.bg }} aria-hidden>
      <Icon size={size * 0.5} color={a.fg} strokeWidth={1.8} />
    </span>
  );
}
