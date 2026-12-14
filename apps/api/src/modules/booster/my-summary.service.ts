import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { MyCertsService } from '../jobs/my-certs.service';
import { autoIndustry, INDUSTRIES, ROADMAP, STAGES } from '../startup/startup.rules';

/** 연속 학습일 최장 길이 (KST 날짜 문자열, 오름차순 중복 없음) */
export function longestRun(days: string[]) {
  let best = 0, run = 0, prev = 0;
  for (const d of days) {
    const t = Date.parse(`${d}T00:00:00Z`);
    run = prev && t - prev === 86400000 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  }
  return best;
}

/**
 * MY 요약 (데모 v3.0 MY 화면). 실제 기록만 집계한다 — 데모의 고정 가산값(+2회, +40시간 등)은 쓰지 않는다.
 */
@Injectable()
export class MySummaryService {
  constructor(private readonly prisma: PrismaService, private readonly myCerts: MyCertsService) {}

  async summary(userId: string) {
    const now = new Date();
    const [enrs, studied, days, user, coupons, passes, favorites, jobProfile, savedJobs, certs, startup, savedPrograms, mapRows] = await Promise.all([
      this.prisma.enrollment.findMany({ where: { userId, status: { not: 'CANCELLED' } }, select: { verification: { select: { status: true } } } }),
      this.prisma.studyRecord.aggregate({ where: { userId, enrollment: { status: { not: 'CANCELLED' } } }, _sum: { totalMin: true } }),
      this.prisma.$queryRaw<{ day: string }[]>`SELECT DISTINCT to_char("endedAt" AT TIME ZONE 'Asia/Seoul', 'YYYY-MM-DD') AS day FROM "StudySession" WHERE "userId" = ${userId} AND "status" = 'COMPLETED' AND "endedAt" IS NOT NULL ORDER BY day`,
      this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { nickname: true } }),
      this.prisma.mallOrder.count({ where: { userId, status: 'ISSUED', OR: [{ couponExpires: null }, { couponExpires: { gt: now } }] } }),
      this.prisma.boosterPass.findMany({ where: { userId, status: 'ACTIVE', expiresAt: { gt: now } }, orderBy: { expiresAt: 'asc' }, include: { offering: { select: { id: true, round: true, cert: { select: { name: true } } } } } }),
      this.prisma.favoriteCertification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 10, include: { cert: { select: { id: true, name: true, field: true, offerings: { where: { hidden: false, status: { in: ['open', 'running'] } }, orderBy: { examDate: 'asc' }, take: 1, select: { id: true, round: true } } } } } }),
      this.prisma.jobProfile.findUnique({ where: { userId } }),
      this.prisma.savedJob.count({ where: { userId } }),
      this.myCerts.list(userId),
      this.prisma.startupProfile.findUnique({ where: { userId } }),
      this.prisma.savedProgram.count({ where: { userId } }),
      this.prisma.certIndustryMap.findMany(),
    ]);
    const points = await this.prisma.pointAccount.findUnique({ where: { userId } });
    const clears = enrs.filter((e) => e.verification?.status === 'APPROVED').length;
    const cnt = (s: string) => certs.filter((c) => c.status === s).length;
    const ov = Object.fromEntries(mapRows.map((m) => [m.certId, { industry: m.industry, reason: m.reason }]));
    const industry = startup?.industry ?? autoIndustry(certs, ov)?.industry ?? null;
    const road = (startup?.roadmap ?? {}) as Record<string, boolean>;
    return {
      nickname: user.nickname,
      stats: { challenges: enrs.length, clears, studyMin: studied._sum.totalMin ?? 0, bestStreak: longestRun(days.map((d) => d.day)), points: points?.balance ?? 0, coupons },
      passes: { active: passes.length, items: passes.slice(0, 3).map((p) => ({ id: p.id, offeringId: p.offeringId, certName: p.offering.cert.name, round: p.offering.round, expiresAt: p.expiresAt })) },
      favorites: favorites.map((f) => ({ certId: f.cert.id, name: f.cert.name, field: f.cert.field, offering: f.cert.offerings[0] ?? null })),
      jobs: { regions: jobProfile?.regions ?? [], roles: jobProfile?.roles ?? [], verified: cnt('VERIFIED'), claimed: cnt('CLAIMED'), preparing: cnt('PREPARING'), saved: savedJobs },
      startup: {
        industry, industryName: industry ? INDUSTRIES.find((i) => i.code === industry)?.name ?? industry : null, fromProfile: !!startup?.industry,
        sido: startup?.sido ?? '', sigungu: startup?.sigungu ?? '', stageLabel: STAGES[startup?.stage ?? 'INTEREST']?.label ?? '',
        roadmap: { done: ROADMAP.filter((t) => road[t.id]).length, total: ROADMAP.length }, savedPrograms,
      },
    };
  }
}
