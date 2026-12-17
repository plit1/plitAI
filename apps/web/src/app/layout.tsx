import type { Metadata, Viewport } from 'next';
import '@/styles/brand/tokens.css';
import '@/styles/brand/tokens-rgb.css';
import './globals.css';
import '@/styles/demo/base-extra.css';
import '@/styles/demo/chat-menu.css';
import '@/styles/demo/pass-jobs.css';
import '@/styles/demo/startup.css';
import '@/styles/demo/finder.css';
import { AuthProvider } from '@/lib/auth';
import { AppShell } from '@/components/shell';

export const metadata: Metadata = {
  metadataBase: new URL('https://plit.ai.kr'),
  title: { default: 'PLIT 플릿 · 자격증 취득부터 취업까지', template: '%s · PLIT' },
  description: '자격증 챌린지에 참여하고 AI 학습관리로 합격하세요. 합격 인증 보상부터 취업·창업 연계까지.',
  openGraph: { siteName: 'PLIT', locale: 'ko_KR', type: 'website' },
  icons: {
    icon: [{ url: '/brand/logo/favicon.svg', type: 'image/svg+xml' }, { url: '/brand/icons/favicon-32.png', sizes: '32x32', type: 'image/png' }],
    apple: [{ url: '/brand/icons/apple-touch-icon-180.png', sizes: '180x180' }],
  },
};
export const viewport: Viewport = { themeColor: '#2D3CBF', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,600..900&family=IBM+Plex+Sans+KR:wght@400;500;600;700&family=Noto+Sans+KR:wght@800;900&display=swap" rel="stylesheet" />
      </head>
      <body>
        <AuthProvider>
          <AppShell>{children}</AppShell>
        </AuthProvider>
      </body>
    </html>
  );
}
