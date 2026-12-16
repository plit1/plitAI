import type { Config } from 'tailwindcss';
/** 디자인 토큰. 구조는 데모 v3.0 과 같고, 강조색은 PLIT 브랜드(Luminous Blue · Aqua Splash) 토큰을 가리킨다 (D-070).
 *  값: src/styles/brand/tokens.css · tokens-rgb.css / 연결: src/app/globals.css */
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        plit: {
          blue: { 50: v('plit-blue-50-rgb'), 100: v('plit-blue-100-rgb'), 400: v('plit-blue-400-rgb'), 500: v('plit-blue-500-rgb'), 700: v('plit-blue-700-rgb'), 800: v('plit-blue-800-rgb'), 900: v('plit-blue-900-rgb') },
          aqua: { 50: v('plit-aqua-50-rgb'), 200: v('plit-aqua-200-rgb'), 500: v('plit-aqua-500-rgb'), 600: v('plit-aqua-600-rgb'), 700: v('plit-aqua-700-rgb'), 800: v('plit-aqua-800-rgb') },
        },
        paper: v('paper'), surface: v('surface'), ink: { DEFAULT: v('ink'), soft: v('ink-soft'), mute: v('ink-mute'), line: v('line') },
        cobalt: { DEFAULT: v('cobalt'), deep: v('cobalt-deep'), tint: v('cobalt-tint') },
        clear: { DEFAULT: v('clear'), deep: v('clear-deep'), tint: v('clear-tint') },
        night: v('night'), risk: { DEFAULT: v('risk'), tint: v('risk-tint') },
        gold: { DEFAULT: v('gold'), tint: v('gold-tint') }, mint: { DEFAULT: v('mint'), tint: v('mint-tint') }, sprout: v('sprout'),
      },
      maxWidth: { app: '1440px' },
      fontFamily: {
        sans: ['"IBM Plex Sans KR"', 'system-ui', '-apple-system', '"Apple SD Gothic Neo"', '"Malgun Gothic"', 'sans-serif'],
        display: ['Archivo', '"Noto Sans KR"', 'sans-serif'],
      },
    },
  },
} satisfies Config;
