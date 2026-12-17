import { StudyService } from '../src/modules/study/study.service';

/** 회차 경쟁 집계 캐시: 동시 요청 공유 · TTL · 무효화 (DB 없이 단위 검증) */
describe('StudyService cohort cache', () => {
  const make = (ttlSec: string) => {
    process.env.COMPETITION_CACHE_SEC = ttlSec;
    const prisma = {
      enrollment: { findMany: jest.fn().mockResolvedValue([{ userId: 'u1', joinedAt: new Date('2026-12-01T00:00:00Z'), record: { totalMin: 10 } }]) },
      $queryRaw: jest.fn().mockResolvedValue([{ userId: 'u1', day: '2026-12-09', m: BigInt(30) }]),
    };
    const svc = new StudyService(prisma as never, {} as never, {} as never, {} as never, {} as never);
    delete process.env.COMPETITION_CACHE_SEC;
    return { svc, prisma };
  };
  const now = new Date('2026-12-10T03:00:00Z');

  it('동시 요청은 한 번만 조회하고, 무효화 후에는 다시 조회한다', async () => {
    const { svc, prisma } = make('30');
    const [a, b] = await Promise.all([svc.cohort('off-1', now), svc.cohort('off-1', now)]);
    expect(a).toBe(b);
    expect(a[0]).toEqual({ userId: 'u1', enrolledDay: '2026-12-01', daily: { '2026-12-09': 30 }, cumulative: 10 });
    await svc.cohort('off-1', now);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    await svc.cohort('off-2', now);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
    svc.invalidateCohort('off-1');
    await svc.cohort('off-1', now);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(3);
    await svc.cohort('off-1', now, true); // fresh=true 는 캐시를 쓰지 않음 (주간 판정 작업)
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(4);
  });

  it('TTL 0 이면 캐시하지 않는다 (테스트 환경 기본값)', async () => {
    const { svc, prisma } = make('0');
    await svc.cohort('off-1', now);
    await svc.cohort('off-1', now);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
  });
});
