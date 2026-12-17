import type { MetadataRoute } from 'next';

/** 웹 앱 매니페스트 — 브랜드 아이콘·테마색 (D-070). theme_color 는 메타 값이라 토큰 대신 blue-500 값을 적는다. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'PLIT 플릿 · 자격증 취득부터 취업까지',
    short_name: 'PLIT',
    start_url: '/',
    display: 'standalone',
    lang: 'ko',
    background_color: '#F3F5FA',
    theme_color: '#2D3CBF',
    icons: [
      { src: '/brand/logo/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
      { src: '/brand/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/brand/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
