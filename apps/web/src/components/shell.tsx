'use client';
/**
 * 앱 공통 틀 — 데모 v3.0 의 헤더·상단 메뉴(폭에 따라 「더보기」로 접힘)·모바일 전체 메뉴·하단 탭 7칸·공부 중 표시·토스트.
 * 데모 기준: demo/v3.0 의 aB(레이아웃)·RfDesktopNav·RfMobileMenu·tB·iB·rB. 데모 전용 '시연' 버튼은 넣지 않는다 (D-060).
 * 정식 추가: 비로그인 시 로그인 버튼, 알림 아이콘, 관리자 메뉴, 로그아웃.
 */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createPortal } from 'react-dom';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Briefcase, Coins, Compass, Gift, House, MessageCircle, Store, Timer, User, type LucideIcon } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { onMateChanged, onUnreadChanged } from '@/lib/notify';
import { GxPetArt } from './pet-art';
import { dismissToast, subscribeToasts, type Toast } from '@/lib/toast';
import { StudyChatWidget } from './study-chat';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

/** 데모의 선 아이콘 (24×24, 선 굵기 2) */
export const IC = {
  gift: 'M20 12v9H4v-9M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z',
  flag: 'M4 22V4h12l-1 4 5 1-2 7H6',
  menu: 'M3 6h18M3 12h18M3 18h18',
  x: 'M18 6 6 18M6 6l12 12',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  chev: 'M6 9l6 6 6-6',
} as const;
export function LineIcon({ d, size = 18, className }: { d: string; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** 로고 SVG 의 가로세로 비율 (public/brand/logo 의 viewBox). 로고의 비율·색·점 위치는 바꾸지 않는다. */
const LOGO_RATIO = { upper: 2156 / 705, lower: 1625 / 932 } as const;
type LogoVariant = keyof typeof LOGO_RATIO;
type LogoTone = 'color' | 'white' | 'mono';

function LogoMark({ variant, tone, height }: { variant: LogoVariant; tone: LogoTone; height: number }) {
  const src = `/brand/logo/plit-logo-${variant}${tone === 'color' ? '' : `-${tone}`}.svg`;
  const box = { display: 'block', height, width: height * LOGO_RATIO[variant] } as const;
  // mono 는 글자색(currentColor)을 따르도록 마스크로 칠한다
  if (tone === 'mono') return <span role="img" aria-label="PLIT" style={{ ...box, background: 'currentColor', WebkitMask: `url(${src}) center / contain no-repeat`, mask: `url(${src}) center / contain no-repeat` }} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="PLIT" draggable={false} style={box} />;
}

/**
 * PLIT 로고 (D-070). variant: upper(대문자 PLiT) · lower(소문자 plit) · auto(모바일 lower, md 이상 upper).
 * tone: color(기본) · white(어두운 배경) · mono(글자색). height 는 대문자 기준 px.
 */
export function Logo({ variant = 'auto', tone = 'color', height = 26, className }: { variant?: LogoVariant | 'auto'; tone?: LogoTone; height?: number; className?: string }) {
  if (variant !== 'auto') return <span className={cx('inline-flex items-center', className)}><LogoMark variant={variant} tone={tone} height={height} /></span>;
  return (
    <span className={cx('inline-flex items-center', className)}>
      <span className="md:hidden"><LogoMark variant="lower" tone={tone} height={28} /></span>
      <span className="hidden md:flex"><LogoMark variant="upper" tone={tone} height={height} /></span>
    </span>
  );
}

interface NavItem { to: string; label: string; end?: boolean; isNew?: boolean; also?: string[] }
/** 상단 메뉴 순서 (데모 RF_NAV_ORDER). 메뉴 링크는 미리 불러오기를 끈다 — 매 화면 10여 건 요청을 줄이고, 없는 경로의 미리 불러오기가 끝나지 않는 문제를 피한다. */
export const NAV: NavItem[] = [
  { to: '/', label: '자격증 챌린지', end: true },
  { to: '/finder', label: '내 자격증 찾기', isNew: true },
  { to: '/ai', label: 'AI 부스터', isNew: true },
  { to: '/jobs', label: '취업하기', isNew: true },
  { to: '/startup', label: '창업하기', isNew: true },
  { to: '/referral', label: '친구와 함께하기', isNew: true, also: ['/invite'] },
  { to: '/open-run', label: '챌린지 오픈런', isNew: true },
  { to: '/community', label: '커뮤니티' },
  { to: '/mall', label: '포인트몰' },
  { to: '/about', label: '플릿 소개' },
];
const navMatch = (r: NavItem, p: string) => (r.end ? p === r.to : [r.to, ...(r.also ?? [])].some((t) => p === t || p.startsWith(t + '/')));

/** 모바일 하단 탭 (데모 tB + 취업하기·창업하기 추가분) */
const TABS: { to: string; label: string; icon: LucideIcon; match: string[] }[] = [
  { to: '/', label: '챌린지', icon: House, match: ['/', '/challenges', '/my-challenges', '/dashboard', '/clear-management', '/verify'] },
  { to: '/finder', label: '자격증 찾기', icon: Compass, match: ['/finder'] },
  { to: '/community', label: '커뮤니티', icon: MessageCircle, match: ['/community', '/study-room'] },
  { to: '/mall', label: '포인트몰', icon: Gift, match: ['/mall'] },
  { to: '/jobs', label: '취업하기', icon: Briefcase, match: ['/jobs'] },
  { to: '/startup', label: '창업하기', icon: Store, match: ['/startup'] },
  { to: '/my', label: 'MY', icon: User, match: ['/my', '/about'] },
];
const tabMatch = (p: string, m: string[]) => m.some((x) => (x === '/' ? p === '/' : p === x || p.startsWith(`${x}/`)));

function DesktopNav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [fit, setFit] = useState(NAV.length);
  const [compact, setCompact] = useState(false);
  const ref = useRef<HTMLDivElement>(null), navRef = useRef<HTMLElement>(null), m1 = useRef<HTMLDivElement>(null), m2 = useRef<HTMLDivElement>(null);
  useEffect(() => setOpen(false), [path]);
  useLayoutEffect(() => {
    const el = navRef.current, a = m1.current, b = m2.current;
    if (!el || !a || !b) return;
    const gap = 4;
    const widths = (row: HTMLElement) => [...row.children].map((c) => (c as HTMLElement).offsetWidth);
    const sum = (ws: number[]) => ws.reduce((s, w) => s + w + gap, 0);
    const calc = () => {
      const avail = el.clientWidth, w1 = widths(a).slice(0, -1), w2 = widths(b), more = w2.pop()!;
      if (sum(w1) <= avail) { setCompact(false); setFit(w1.length); return; }
      setCompact(true);
      let n = w2.length, used = sum(w2);
      if (used <= avail) { setFit(n); return; }
      while (n > 1 && used + more + gap > avail) { n--; used -= w2[n] + gap; }
      setFit(n);
    };
    calc();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(calc); ro.observe(el); ro.observe(a);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', h); window.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); window.removeEventListener('keydown', k); };
  }, [open]);
  const base = 'flex min-h-[44px] items-center rounded-lg px-3 text-[15px] font-semibold transition rf-nowrap';
  const shown = NAV.slice(0, fit), hidden = NAV.slice(fit), moreOn = hidden.some((r) => navMatch(r, path));
  const More = ({ c }: { c?: boolean }) => (<span className={cx('rf-more-btn', c && 'rf-nav-c')}>더보기<span className="rf-new">NEW</span><LineIcon d={IC.chev} size={16} /></span>);
  return (
    <nav ref={navRef} className="hidden flex-1 items-center gap-1 md:flex rf-nav" aria-label="주요 메뉴">
      <div ref={m1} className="rf-nav-measure" aria-hidden="true">{NAV.map((r) => <span key={r.to} className={base}>{r.label}</span>)}<More /></div>
      <div ref={m2} className="rf-nav-measure" aria-hidden="true">{NAV.map((r) => <span key={r.to} className={cx(base, 'rf-nav-c')}>{r.label}</span>)}<More c /></div>
      {shown.map((r) => (
        <Link key={r.to} href={r.to} prefetch={false} aria-current={navMatch(r, path) ? 'page' : undefined} className={cx(base, compact && 'rf-nav-c', navMatch(r, path) ? 'text-ink plit-nav-active' : 'text-ink-mute hover:text-ink')}>{r.label}</Link>
      ))}
      {hidden.length > 0 && (
        <div ref={ref} className="rf-nav-more">
          <button type="button" className={cx('rf-more-btn', compact && 'rf-nav-c', moreOn && 'is-on')} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)}>
            더보기{hidden.some((r) => r.isNew) && <span className="rf-new">NEW</span>}<LineIcon d={IC.chev} size={16} />
          </button>
          {open && (
            <div className="rf-dd">
              {hidden.map((r) => (
                <Link key={r.to} href={r.to} prefetch={false} className={cx('rf-dd-item', navMatch(r, path) && 'is-on')}>{r.label}{r.isNew && <span className="rf-new">NEW</span>}</Link>
              ))}
            </div>
          )}
        </div>
      )}
    </nav>
  );
}

function MobileMenu({ unread }: { unread: number }) {
  const path = usePathname();
  const { me, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; closeRef.current?.focus(); window.addEventListener('keydown', k);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', k); };
  }, [open]);
  const more = [
    { to: '/ai', label: 'AI 부스터 분석' }, { to: '/my/passes', label: '플릿 부스터 패스' }, { to: '/my', label: 'MY' },
    ...(me ? [{ to: '/notifications', label: unread ? `알림 ${unread > 99 ? '99+' : unread}` : '알림' }] : []),
    ...(me && me.role !== 'USER' ? [{ to: '/admin', label: '관리자' }] : []),
  ];
  return (
    <>
      <button type="button" className="rf-mob-only rf-icon-btn" aria-label="전체 메뉴 열기" aria-expanded={open} onClick={() => setOpen(true)}>
        <LineIcon d={IC.menu} size={20} /><span className="rf-dot" aria-hidden="true" />
      </button>
      {open && createPortal(
        <div className="rf-drawer-wrap">
          <div className="rf-backdrop" onClick={() => setOpen(false)} aria-hidden="true" />
          <nav className="rf-drawer" role="dialog" aria-modal="true" aria-label="전체 메뉴">
            <div className="rf-drawer-head"><b>전체 메뉴</b><button ref={closeRef} type="button" className="rf-icon-btn" aria-label="메뉴 닫기" onClick={() => setOpen(false)}><LineIcon d={IC.x} size={20} /></button></div>
            <p className="rf-drawer-sec">주요 메뉴</p>
            {NAV.map((r) => (
              <Link key={r.to} href={r.to} prefetch={false} className={cx('rf-drawer-item', r.isNew && 'is-new', navMatch(r, path) && 'is-on')}>
                {r.isNew && <LineIcon d={r.to === '/referral' ? IC.gift : IC.flag} size={18} />}{r.label}{r.isNew && <span className="rf-new">NEW</span>}
              </Link>
            ))}
            <p className="rf-drawer-sec">더보기</p>
            {more.map((r) => <Link key={r.to} href={r.to} prefetch={false} className={cx('rf-drawer-item', path === r.to && 'is-on')}>{r.label}</Link>)}
            {me ? <button type="button" className="rf-drawer-item" onClick={() => { setOpen(false); logout(); }}>로그아웃</button>
              : <Link href="/login" className="rf-drawer-item">로그인 · 회원가입</Link>}
          </nav>
        </div>, document.body)}
    </>
  );
}

/** 공부 중·일시정지 세션이 있으면 화면 오른쪽 아래에 시간 표시 (데모 iB) */
interface Active { id?: string; enrollmentId: string; running: boolean; elapsedSec: number; certName: string | null }
const clock = (s: number) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return `${h ? `${h}:` : ''}${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}`; };
function StudyPill() {
  const { me } = useAuth(); const path = usePathname();
  const [a, setA] = useState<{ v: Active; at: number } | null>(null);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!me) { setA(null); return; }
    api<Active>('/me/study/active').then((v) => setA(v?.id ? { v, at: Date.now() } : null)).catch(() => setA(null));
  }, [me, path]);
  useEffect(() => { if (!a?.v.running) return; const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t); }, [a]);
  if (!a || path.endsWith('/study')) return null;
  const sec = a.v.elapsedSec + (a.v.running ? Math.floor((Date.now() - a.at) / 1000) : 0);
  return (
    <Link href={`/clear-management/${a.v.enrollmentId}/study`} className="fixed bottom-[calc(76px+env(safe-area-inset-bottom,0px))] right-4 z-40 flex min-h-[44px] items-center gap-2 rounded-full bg-night px-4 text-sm font-semibold text-white shadow-lg md:bottom-6">
      <Timer size={16} className={a.v.running ? 'text-clear' : 'text-white/60'} aria-hidden />
      <span className="num">{clock(sec)}</span>
      <span className="text-white/70">{a.v.certName} {a.v.running ? '공부 중' : '일시정지'}</span>
    </Link>
  );
}

function Toasts() {
  const [list, setList] = useState<Toast[]>([]);
  useEffect(() => subscribeToasts(setList), []);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top,0px)+12px)] z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
      {list.map((n) => (
        <button key={n.id} type="button" onClick={() => dismissToast(n.id)} className={cx('plit-toast pointer-events-auto w-full max-w-sm rounded-2xl px-4 py-3 text-left shadow-[0_12px_32px_-12px_rgba(14,21,48,0.45)]',
          n.tone === 'clear' && 'bg-clear text-night', n.tone === 'info' && 'bg-night text-white', n.tone === 'reward' && 'bg-gold-tint text-ink', n.tone === 'error' && 'bg-risk text-white')}>
          <div className={cx('font-bold', n.tone === 'clear' && 'num num-x text-lg')}>{n.title}</div>
          {n.body && <div className="mt-0.5 text-sm opacity-80">{n.body}</div>}
        </button>
      ))}
    </div>
  );
}

type HeaderMate = { pet: { species: 'DOG' | 'CAT'; name: string; costume: string } | null; level: number };
/** 데모 GxPetHeaderChip — 메이트가 있을 때만: 얼굴 + LV (화면 이동·메이트 변경 시 갱신) */
function MateChip() {
  const { me } = useAuth(); const path = usePathname();
  const [m, setM] = useState<HeaderMate | null>(null);
  useEffect(() => {
    if (!me || me.passwordChangeRequired) { setM(null); return; }
    const load = () => { api<HeaderMate>('/me/mate').then(setM).catch(() => undefined); };
    load(); return onMateChanged(load);
  }, [me, path]);
  if (!me || !m?.pet) return null;
  return (
    <Link href="/my/mate" className="flex min-h-[44px] items-center gap-1 rounded-lg px-1 text-xs font-semibold" aria-label={`나의 메이트 ${m.pet.name} LV.${m.level}`} data-testid="mate-chip">
      <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-surface"><GxPetArt species={m.pet.species} level={m.level} costume={m.pet.costume} size={30} still /></span>
      <span className="num hidden sm:inline">LV.{m.level}</span>
    </Link>
  );
}

function useUnread() {
  const { me } = useAuth(); const path = usePathname();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!me || me.passwordChangeRequired) { setN(0); return; }
    const load = () => { api<{ unread: number }>('/me/notifications/unread').then((r) => setN(r.unread)).catch(() => undefined); };
    load(); return onUnreadChanged(load);
  }, [me, path]);
  return n;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { me, ready, logout } = useAuth();
  const unread = useUnread();
  useEffect(() => { window.scrollTo({ top: 0 }); }, [path]);
  return (
    <div id="app-root" className="min-h-full">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-surface focus:p-3">본문으로 바로가기</a>
      <header className="sticky top-[env(safe-area-inset-top,0px)] z-30 border-b border-ink-line bg-paper/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-app items-center gap-6 px-4 md:h-16 md:px-8">
          <Link href="/" className="flex min-h-[44px] items-center" aria-label="PLIT 홈"><Logo /></Link>
          <DesktopNav />
          <div className="ml-auto flex items-center gap-1 md:gap-2">
            {me && !me.passwordChangeRequired && (
              <Link href="/notifications" className="hidden min-h-[44px] items-center rounded-lg px-2 text-ink-soft hover:text-ink md:flex" aria-label={`알림${unread ? ` ${unread}개 읽지 않음` : ''}`}>
                <span className="relative"><LineIcon d={IC.bell} size={18} />{unread > 0 && <span className="absolute -right-2 -top-1.5 rounded-full bg-risk px-1 text-[10px] font-bold leading-4 text-white" data-testid="unread-count">{unread > 99 ? '99+' : unread}</span>}</span>
              </Link>
            )}
            {me && me.role !== 'USER' && <Link href="/admin" className="hidden min-h-[44px] items-center rounded-lg px-2 text-xs font-semibold text-gold hover:bg-gold-tint md:flex">관리자</Link>}
            <MateChip />
            <MobileMenu unread={unread} />
            {ready && me && (
              <Link href="/my/points" className="flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-sm font-semibold" aria-label={`보유 포인트 ${me.points.toLocaleString()}P`}>
                <Coins size={16} className="text-gold" aria-hidden /><span className="num">{me.points.toLocaleString()}P</span>
              </Link>
            )}
            {ready && (me ? (
              <Link href="/my" className={cx('hidden min-h-[44px] items-center gap-2 rounded-full pl-1 pr-3 text-sm font-semibold md:flex', (path === '/my' || path.startsWith('/my/')) ? 'bg-surface' : 'hover:bg-surface')}>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-cobalt text-xs font-bold text-white">{me.nickname.slice(0, 1)}</span>MY
              </Link>
            ) : (
              <Link href="/login" className="flex min-h-[44px] items-center rounded-full bg-cobalt px-4 text-sm font-semibold text-white hover:bg-cobalt-deep">로그인</Link>
            ))}
            {ready && me && <button type="button" onClick={logout} className="hidden min-h-[44px] items-center rounded-lg px-2 text-xs font-semibold text-ink-mute hover:text-ink md:flex">로그아웃</button>}
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-app px-4 pb-[calc(96px+env(safe-area-inset-bottom,0px))] pt-5 md:px-8 md:pb-16 md:pt-8">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-line bg-surface/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur md:hidden" aria-label="하단 메뉴">
        <ul className="grid grid-cols-5 jb-tab6">
          {TABS.map((t) => {
            const on = tabMatch(path, t.match); const I = t.icon;
            return (
              <li key={t.to}>
                <Link href={t.to} prefetch={false} aria-current={on ? 'page' : undefined} className={cx('flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold', on ? 'text-cobalt' : 'text-ink-mute')}>
                  <I size={21} strokeWidth={on ? 2.4 : 1.8} aria-hidden />{t.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <StudyPill />
      <StudyChatWidget />
      <Toasts />
    </div>
  );
}
