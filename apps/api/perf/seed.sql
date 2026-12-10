-- 성능 점검용 대용량 데이터 (출시 1년 차 가정). 기본 시드(자격증·회차·정책·데모 콘텐츠) 이후 실행.
-- 전용 DB(plit_perf_test)에서만 사용 — perf/run.sh 가 매번 새로 만든다. 경쟁 집계에 포함되도록 isTest=false 로 넣지만
-- 이 DB 는 운영·스테이징과 분리된 로컬 성능 측정 전용이다. 비밀번호 'Perf-test-2026' 공통 (@example.com).
\set ON_ERROR_STOP on
BEGIN;

-- 회원 10,000 (가입일 최근 1년 분산)
INSERT INTO "User" (id, email, "emailVerified", "passwordHash", nickname, role, status, "referralCode", "isTest", "createdAt", "updatedAt")
SELECT 'pu' || i, 'perf' || i || '@example.com', true, :'pwhash', '성능' || i, 'USER', 'ACTIVE', 'PF' || lpad(i::text, 6, '0'), false,
       now() - (random() * interval '365 days'), now()
FROM generate_series(1, 10000) i;

-- 포인트: 가입 축하 + 적립 4건씩 (원장 50,000) → 잔액 계좌
INSERT INTO "PointLedgerEntry" (id, "userId", type, amount, "balanceAfter", reason, "dedupeKey", "isVirtual", "createdAt")
SELECT 'pl' || u || '_' || k, 'pu' || u, 'EARN', CASE WHEN k = 0 THEN 3500 ELSE 500 END, 3500 + k * 500,
       CASE WHEN k = 0 THEN '가입 축하 포인트' ELSE '성능 점검 적립' END, 'perf:' || u || ':' || k, true, now() - ((5 - k) * interval '30 days')
FROM generate_series(1, 10000) u, generate_series(0, 4) k;
INSERT INTO "PointAccount" ("userId", balance, version, "updatedAt") SELECT 'pu' || u, 5500, 5, now() FROM generate_series(1, 10000) u;

-- 참여 20,000: 인기 회차(industrial-safety-2027-1) 3,000명 + 나머지 회차에 고르게 17,000
INSERT INTO "Enrollment" (id, "userId", "offeringId", "certId", plan, status, "policyVersion", "rewardSnapshot", "joinedAt", "updatedAt")
SELECT 'pe' || i, 'pu' || i, 'industrial-safety-2027-1', 'industrial-safety', CASE WHEN i % 4 = 0 THEN 'PREMIUM' ELSE 'FREE' END::"Plan",
       'ACTIVE', '2026-10-v2.2', CASE WHEN i % 4 = 0 THEN 20000 ELSE 2000 END, now() - interval '40 days', now()
FROM generate_series(1, 3000) i;
WITH offs AS (SELECT id, "certId", row_number() OVER (ORDER BY id) - 1 AS n, count(*) OVER () AS total FROM "ChallengeOffering" WHERE id <> 'industrial-safety-2027-1')
INSERT INTO "Enrollment" (id, "userId", "offeringId", "certId", plan, status, "policyVersion", "rewardSnapshot", "joinedAt", "updatedAt")
SELECT 'pe' || (3000 + i), 'pu' || (3001 + (i % 7000)), o.id, o."certId", 'FREE', 'ACTIVE', '2026-10-v2.2', 2000, now() - interval '30 days', now()
FROM generate_series(1, 17000) i JOIN offs o ON o.n = (i / 7000 + i) % o.total
ON CONFLICT ("userId", "offeringId") DO NOTHING;

INSERT INTO "StudyRecord" (id, "enrollmentId", "userId", progress, "totalMin", streak, "lastStudyDate", subjects, missions, "updatedAt")
SELECT 'pr' || substr(e.id, 3), e.id, e."userId", random() * 60, (random() * 3000)::int, (random() * 20)::int,
       to_char(now() + interval '9 hours' - interval '1 day', 'YYYY-MM-DD'), '[]', '[]', now()
FROM "Enrollment" e WHERE e.id LIKE 'pe%';

UPDATE "ChallengeOffering" o SET "freeJoined" = s.f, "premiumJoined" = s.p, "freeCap" = GREATEST("freeCap", s.f), "premiumCap" = GREATEST("premiumCap", s.p)
FROM (SELECT "offeringId", count(*) FILTER (WHERE plan = 'FREE') f, count(*) FILTER (WHERE plan = 'PREMIUM') p FROM "Enrollment" GROUP BY 1) s
WHERE s."offeringId" = o.id;

-- 학습 기록 300,000: 인기 회차 참여자 3,000명 × 최근 30일 중 50일치 분량 (경쟁 지표 집계 부하) + 나머지
INSERT INTO "StudySession" (id, "userId", "enrollmentId", status, "startedAt", "endedAt", "elapsedSec", minutes, "createdAt")
SELECT 'ps' || g, e."userId", e.id, 'COMPLETED', t, t + (m || ' minutes')::interval, m * 60, m, t
FROM (
  SELECT g, 1 + (g % 3000) AS idx, now() - (random() * interval '30 days') AS t, 10 + (random() * 110)::int AS m
  FROM generate_series(1, 150000) g
) x JOIN "Enrollment" e ON e.id = 'pe' || x.idx;
INSERT INTO "StudySession" (id, "userId", "enrollmentId", status, "startedAt", "endedAt", "elapsedSec", minutes, "createdAt")
SELECT 'ps' || (150000 + g), e."userId", e.id, 'COMPLETED', t, t + (m || ' minutes')::interval, m * 60, m, t
FROM (
  SELECT g, 3001 + (g % 17000) AS idx, now() - (random() * interval '60 days') AS t, 10 + (random() * 110)::int AS m
  FROM generate_series(1, 150000) g
) x JOIN "Enrollment" e ON e.id = 'pe' || x.idx;

-- 커뮤니티 글 5,000
INSERT INTO "CommunityPost" (id, "authorId", category, title, body, origin, "isPublic", status, "createdAt", "updatedAt")
SELECT 'pp' || i, 'pu' || (1 + i % 10000), (ARRAY['질문', '응원', '학습 기록', '합격 후기'])[1 + i % 4], '성능 점검 글 ' || i,
       repeat('공부 기록과 질문 내용입니다. ', 20), 'COMMUNITY', true, 'VISIBLE', now() - (random() * interval '180 days'), now()
FROM generate_series(1, 5000) i;

-- 광고 이벤트 200,000
INSERT INTO "AdEvent" (id, "campaignId", "eventType", "sessionId", placement, "occurredAt")
SELECT 'pa' || i, (SELECT id FROM "AdCampaign" ORDER BY id LIMIT 1 OFFSET (i % 3)), CASE WHEN i % 20 = 0 THEN 'CLICK' ELSE 'IMPRESSION' END,
       's_perf' || (i % 50000), 'finder-' || (i % 12), now() - (random() * interval '90 days')
FROM generate_series(1, 200000) i;

COMMIT;
ANALYZE;
SELECT 'users' k, count(*) FROM "User" UNION ALL SELECT 'enrollments', count(*) FROM "Enrollment"
UNION ALL SELECT 'study_sessions', count(*) FROM "StudySession" UNION ALL SELECT 'ledger', count(*) FROM "PointLedgerEntry"
UNION ALL SELECT 'posts', count(*) FROM "CommunityPost" UNION ALL SELECT 'ad_events', count(*) FROM "AdEvent";
