/** API 를 같은 오리진(/api)으로 프록시 → refresh 쿠키 SameSite=Strict 유지, CORS 불필요 */
const API = process.env.API_ORIGIN || 'http://localhost:4000';
/**
 * 콘텐츠 보안 정책(CSP) — 1단계: 보고 전용(Report-Only). 위반은 /api/v1/security/csp-report 로만 보고되고 차단하지 않는다.
 * 스테이징에서 위반이 없음을 확인한 뒤 CSP_ENFORCE=true 로 차단 전환. (Next.js 하이드레이션 인라인 스크립트 때문에 'unsafe-inline' 유지)
 * 외부 허용: 토스페이먼츠 결제위젯(스크립트·iframe·API), Google Fonts.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://js.tosspayments.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' wss: https://*.tosspayments.com",
  "frame-src https://*.tosspayments.com",
  "frame-ancestors 'none'",
  "form-action 'self' https://*.tosspayments.com",
  "base-uri 'self'",
  "object-src 'none'",
  'report-uri /api/v1/security/csp-report',
].join('; ');
const CSP_HEADER = process.env.CSP_ENFORCE === 'true' ? 'Content-Security-Policy' : 'Content-Security-Policy-Report-Only';
export default {
  output: 'standalone', // 배포용 최소 실행 파일 (Docker 이미지)
  outputFileTracingRoot: new URL('../../', import.meta.url).pathname, // 모노레포 루트 기준 의존성 추적
  reactStrictMode: true,
  poweredByHeader: false,
  async rewrites() { return [{ source: '/api/:path*', destination: `${API}/api/:path*` }]; },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Frame-Options', value: 'DENY' }, { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
      { key: CSP_HEADER, value: CSP },
    ] }];
  },
};
