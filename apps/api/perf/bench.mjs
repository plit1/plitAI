// 주요 API 부하 측정 (autocannon). 사용: node perf/bench.mjs <apiBase> <durationSec> <connections>
// 기준(목표): 읽기 p95 < 300ms, 쓰기 p95 < 500ms, 오류 0.
import autocannon from 'autocannon';

const [base, durationArg = '15', connArg = '20'] = process.argv.slice(2);
const duration = Number(durationArg), connections = Number(connArg);
const j = (r) => r.json();

const login = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'perf1@example.com', password: 'Perf-test-2026' }) }).then(j);
if (!login.accessToken) throw new Error('perf 로그인 실패: ' + JSON.stringify(login));
const auth = { authorization: `Bearer ${login.accessToken}` };
const feed = await fetch(`${base}/ads/feed`).then(j);
const campaignId = (Array.isArray(feed) ? feed : feed.items ?? feed.campaigns ?? [])[0]?.id;

const cases = [
  { name: 'GET /certifications', path: '/certifications' },
  { name: 'GET /challenges', path: '/challenges' },
  { name: 'GET /challenges/:id (인기 회차)', path: '/challenges/industrial-safety-2027-1' },
  { name: 'GET /community/posts', path: '/community/posts' },
  { name: 'GET /jobs', path: '/jobs' },
  { name: 'GET /ads/feed', path: '/ads/feed' },
  { name: 'GET /me/points (인증)', path: '/me/points', headers: auth },
  { name: 'GET /me/points/history (인증)', path: '/me/points/history', headers: auth },
  { name: 'GET /enrollments/:id/dashboard (경쟁 지표, 3,000명 회차)', path: '/enrollments/pe1/dashboard', headers: auth },
  { name: 'GET /me/enrollments (인증)', path: '/me/enrollments', headers: auth },
];
if (campaignId) cases.push({
  name: 'POST /ads/events (쓰기)', path: '/ads/events', method: 'POST', headers: { 'content-type': 'application/json' },
  // 같은 IP 는 분당 120건으로 제한되므로(의도된 보호), 쓰기 경로 자체를 재려고 로컬에서만 접속자 IP 를 바꿔 보낸다.
  requests: [{ setupRequest: (req) => {
    const n = Math.floor(Math.random() * 1e9);
    return { ...req, headers: { ...req.headers, 'x-forwarded-for': `10.${(n >> 16) & 255}.${(n >> 8) & 255}.${n & 255}` },
      body: JSON.stringify({ campaignId, eventType: 'IMPRESSION', sessionId: 'perfbench' + n, placement: 'finder-' + (n % 12) }) };
  } }],
});

const rows = [];
const only = process.env.PERF_ONLY;
for (const c of cases.filter((x) => !only || x.name.includes(only))) {
  const r = await autocannon({
    url: base + c.path, method: c.method ?? 'GET', headers: c.headers, connections, duration,
    ...(c.requests ? { requests: c.requests } : {}),
  });
  const limited = r.statusCodeStats?.['429']?.count ?? 0;
  const bad = r.non2xx - limited + r.errors + r.timeouts;
  rows.push({ limited, name: c.name, rps: Math.round(r.requests.average), p50: r.latency.p50, p95: r.latency.p97_5 ?? r.latency.p95, p99: r.latency.p99, bad });
  console.error(`done: ${c.name}`);
}
console.log(`connections=${connections} duration=${duration}s`);
console.log('| 엔드포인트 | RPS | p50 ms | p97.5 ms | p99 ms | 오류 | 429 |');
console.log('|---|---:|---:|---:|---:|---:|---:|');
for (const r of rows) console.log(`| ${r.name} | ${r.rps} | ${r.p50} | ${r.p95} | ${r.p99} | ${r.bad} | ${r.limited} |`);
