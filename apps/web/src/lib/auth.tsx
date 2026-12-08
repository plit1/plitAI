'use client';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, onAuthChange, refresh, setAccessToken, hasToken } from './api';

export interface Me { id: string; email: string | null; nickname: string; role: 'USER' | 'OPERATOR' | 'SUPER_ADMIN'; points: number; referralCode: string; activeEnrollments: number; activePasses: number; providers: string[]; passwordChangeRequired?: boolean; mfaEnabled?: boolean }
interface Ctx { me: Me | null; ready: boolean; reload: () => Promise<void>; logout: () => Promise<void>; setSession: (token: string) => Promise<void>; whenReady: () => Promise<Me | null> }
const AuthCtx = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const meRef = useRef<Me | null>(null);
  const readyPromise = useRef<Promise<void> | null>(null);
  const reload = useCallback(async () => { const m = hasToken() ? await api<Me>('/me').catch(() => null) : null; meRef.current = m; setMe(m); }, []);

  useEffect(() => {
    readyPromise.current = refresh().then(reload).finally(() => setReady(true));
  }, [reload]);
  /** 페이지 첫 로딩의 로그인 확인(느린 네트워크에서 1~2초)이 끝난 뒤의 회원 정보. 버튼 처리에서 '비로그인' 오판 방지 */
  const whenReady = useCallback(async () => { await readyPromise.current; return meRef.current; }, []);
  useEffect(() => onAuthChange(() => { if (!hasToken()) setMe(null); }), []);

  const setSession = useCallback(async (token: string) => { setAccessToken(token); await reload(); }, [reload]);
  const logout = useCallback(async () => { await api('/auth/logout', { method: 'POST' }).catch(() => {}); setAccessToken(null); meRef.current = null; setMe(null); }, []);

  return <AuthCtx.Provider value={{ me, ready, reload, logout, setSession, whenReady }}><PasswordGate me={me} />{children}</AuthCtx.Provider>;
}

/** 임시 비밀번호 계정(최초 관리자 등)은 비밀번호를 바꿀 때까지 변경 화면으로 보낸다 (서버도 403 으로 강제) */
function PasswordGate({ me }: { me: Me | null }) {
  const path = usePathname(); const router = useRouter();
  useEffect(() => { if (me?.passwordChangeRequired && path !== '/my/password') router.replace('/my/password'); }, [me, path, router]);
  return null;
}

export const useAuth = () => { const c = useContext(AuthCtx); if (!c) throw new Error('AuthProvider 필요'); return c; };
