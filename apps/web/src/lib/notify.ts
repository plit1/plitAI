'use client';
const listeners = new Set<() => void>();
export const onUnreadChanged = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const notifyUnreadChanged = () => listeners.forEach((f) => f());
/** 메이트 변경(입양·이름·종류·코스튬) → 헤더 메이트 칩 갱신 */
const mateListeners = new Set<() => void>();
export const onMateChanged = (f: () => void) => { mateListeners.add(f); return () => { mateListeners.delete(f); }; };
export const notifyMateChanged = () => mateListeners.forEach((f) => f());
