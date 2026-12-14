/** 화면 상단 알림(토스트) — 데모 v3.0 과 같은 톤(clear·info·reward·error) */
export type ToastTone = 'clear' | 'info' | 'reward' | 'error';
export interface Toast { id: number; tone: ToastTone; title: string; body?: string }
let seq = 0;
let items: Toast[] = [];
const subs = new Set<(t: Toast[]) => void>();
const emit = () => subs.forEach((f) => f(items));
export const subscribeToasts = (f: (t: Toast[]) => void) => { subs.add(f); f(items); return () => { subs.delete(f); }; };
export const dismissToast = (id: number) => { items = items.filter((t) => t.id !== id); emit(); };
export function toast(t: Omit<Toast, 'id'>, ms = 3200) {
  const id = ++seq;
  items = [...items, { ...t, id }].slice(-3);
  emit();
  setTimeout(() => dismissToast(id), ms);
  return id;
}
