'use client';
/** 챌린지 목록·카드 공통 데이터 — 서버 값만 쓴다 (D-059: 시연 숫자 없음) */
import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { useAuth } from './auth';

export interface Offering {
  id: string; certId: string; certName: string; field: string; tagline: string; difficulty: number; challengeType: string;
  round: string; status: string; recruitEnd: string; examDate: string; opensAt?: string | null; openInDays?: number | null; durationDays: number; recruitDaysLeft: number; examDaysLeft: number;
  free: { cap: number; joined: number; remaining: number }; premium: { cap: number; joined: number; remaining: number }; popularity: number;
}
export interface MyEnrollment {
  id: string; plan: 'FREE' | 'PREMIUM'; effectivePlan: string; status: string; joinedAt: string; rewardSnapshot: number;
  offering: Offering; record: { progress: number; totalMin: number; streak: number; todayMin: number; recommendedMin: number } | null;
  verification: { status: string } | null;
}
export interface Plans { policyVersion: string; plans: { plan: 'FREE' | 'PREMIUM'; label: string; price: number; reward: number }[]; refundDays: number }

/** 모집 현황 (데모 Vn) */
export const seats = (o: Offering) => {
  const total = o.free.joined + o.premium.joined, cap = o.free.cap + o.premium.cap;
  return { total, cap, free: o.free.joined, premium: o.premium.joined, freeLeft: o.free.remaining, premiumLeft: o.premium.remaining, pct: cap ? Math.round((total / cap) * 100) : 0 };
};
/** 모집 상태 표시 (데모 Kh) */
export function recruitState(o: Offering) {
  const s = seats(o), d = o.recruitDaysLeft;
  if (o.status === 'upcoming') return { label: '오픈 예정', tone: 'mute' as const, closed: true, d };
  if (o.status === 'closed' || d < 0) return { label: '모집 마감', tone: 'mute' as const, closed: true, d };
  if (s.freeLeft === 0 && s.premiumLeft === 0) return { label: '정원 마감', tone: 'mute' as const, closed: true, d };
  if (d <= 3) return { label: d === 0 ? '오늘 마감' : `마감 임박 D-${d}`, tone: 'risk' as const, closed: false, d };
  return { label: `D-${d}`, tone: 'cobalt' as const, closed: false, d };
}

/** 회원별 상태: 찜한 자격증, 참여 중인 회차 (비로그인이면 비어 있음) */
export function useMemberState() {
  const { me } = useAuth();
  const [favs, setFavs] = useState<Set<string>>(new Set());
  const [enrollments, setEnrollments] = useState<MyEnrollment[]>([]);
  useEffect(() => {
    if (!me) { setFavs(new Set()); setEnrollments([]); return; }
    api<{ certId: string }[]>('/me/favorites').then((r) => setFavs(new Set(r.map((f) => f.certId)))).catch(() => undefined);
    api<MyEnrollment[]>('/me/enrollments').then(setEnrollments).catch(() => undefined);
  }, [me]);
  const toggleFav = useCallback(async (certId: string) => {
    if (!me) { window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`; return; }
    const on = favs.has(certId);
    setFavs((s) => { const n = new Set(s); if (on) n.delete(certId); else n.add(certId); return n; });
    try { await api(`/certifications/${certId}/favorite`, { method: on ? 'DELETE' : 'PUT' }); }
    catch { setFavs((s) => { const n = new Set(s); if (on) n.add(certId); else n.delete(certId); return n; }); }
  }, [me, favs]);
  return { favs, enrollments, enrolledOfferings: new Set(enrollments.filter((e) => e.status !== 'CANCELLED').map((e) => e.offering.id)), toggleFav };
}

let plansCache: Promise<Plans> | null = null;
export function usePlans() {
  const [p, setP] = useState<Plans | null>(null);
  useEffect(() => { (plansCache ??= api<Plans>('/policy/plans')).then(setP).catch(() => { plansCache = null; }); }, []);
  return p;
}
export const rewardOf = (p: Plans | null, plan: 'FREE' | 'PREMIUM') => p?.plans.find((x) => x.plan === plan)?.reward ?? null;
