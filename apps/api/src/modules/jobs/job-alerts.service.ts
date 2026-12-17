import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { NotificationsService, NotifyInput } from '../notifications/notifications.service';
import { JobsService } from './jobs.service';

const DAY = 86400000;
const NEW_PER_RUN = 3;

/**
 * 채용공고 인앱 알림 배치 (1시간 주기·재실행 안전 — 알림 dedupeKey 로 1회).
 * 취업 추천 동의한 사용자만, 동의(또는 알림 켠) 시각 이후 3일 이내 일만 알린다 — 과거 이력을 한꺼번에 보내지 않음.
 *  - 챌린지 참가 → 연관 직무 탐색 안내 (alertJoin)
 *  - 합격 인증 승인 → 관련 공고 안내 (alertClear)
 *  - 조건에 맞는 신규 공고(맞춤도 높음) → 회당 최대 3건 (alertNew, 켠 이후 등록 공고만)
 * 관심공고 마감 3일 전 안내는 NotificationsService.runDaily 가 alertDeadline 을 보고 보낸다.
 * 외부 발송(이메일·푸시) 없음.
 */
@Injectable()
export class JobAlertsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('JobAlerts');
  private timer?: NodeJS.Timeout;
  constructor(private readonly prisma: PrismaService, private readonly jobs: JobsService, private readonly notifications: NotificationsService) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => this.run().catch((e) => this.logger.error(e)), 3600_000);
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  async run(now = new Date()) {
    const since = new Date(now.getTime() - 3 * DAY);
    const users = await this.prisma.jobSettings.findMany({ where: { recommendConsent: true, OR: [{ alertJoin: true }, { alertClear: true }, { alertNew: true }] } });
    const out: NotifyInput[] = [];
    const certNames = new Map((await this.prisma.certification.findMany({ select: { id: true, name: true } })).map((c) => [c.id, c.name]));
    for (const u of users) {
      const from = new Date(Math.max(since.getTime(), u.recommendConsentAt?.getTime() ?? now.getTime()));
      if (u.alertJoin) {
        const enrs = await this.prisma.enrollment.findMany({ where: { userId: u.userId, status: { not: 'CANCELLED' }, joinedAt: { gte: from, lte: now } }, select: { id: true, certId: true } });
        for (const e of enrs) {
          const nm = certNames.get(e.certId) ?? e.certId;
          out.push({ userId: u.userId, type: 'JOB_CERT_JOIN', title: `${nm} 관련 직무를 미리 살펴보세요`, body: `${nm} 자격증을 쓰는 직무와 채용공고를 취업하기에서 확인할 수 있어요.`, link: `/jobs/cert/${e.certId}`, dedupeKey: `job-join:${e.id}` });
        }
      }
      if (u.alertClear) {
        const vs = await this.prisma.passVerification.findMany({ where: { userId: u.userId, status: 'APPROVED', reviewedAt: { gte: from, lte: now } }, select: { enrollmentId: true, enrollment: { select: { certId: true } } } });
        for (const v of vs) {
          const nm = certNames.get(v.enrollment.certId) ?? v.enrollment.certId;
          out.push({ userId: u.userId, type: 'JOB_CERT_CLEAR', title: `${nm} 합격! 관련 채용공고가 있어요`, body: '합격을 축하해요. 이제 취업까지 도전해 보세요!', link: `/jobs?cert=${v.enrollment.certId}`, dedupeKey: `job-clear:${v.enrollmentId}` });
        }
      }
      if (u.alertNew && u.alertNewSince) {
        const postedFrom = new Date(Math.max(since.getTime(), u.alertNewSince.getTime()));
        const fresh = new Set((await this.prisma.jobPosting.findMany({ where: { status: 'ACTIVE', createdAt: { gte: postedFrom, lte: now } }, select: { id: true } })).map((j) => j.id));
        if (fresh.size) {
          const r = await this.jobs.search(u.userId, { sort: 'match' });
          const hits = r.items.filter((j) => j.match?.level === 'HIGH' && j.life !== 'EXPIRED' && fresh.has(j.id)).slice(0, NEW_PER_RUN);
          for (const j of hits) out.push({ userId: u.userId, type: 'JOB_NEW_MATCH', title: '내 조건에 맞는 새 채용공고가 있어요', body: `${j.companyName} · ${j.title}`, link: `/jobs/${j.id}`, dedupeKey: `job-new:${u.userId}:${j.id}` });
        }
      }
    }
    const before = await this.prisma.notification.count({ where: { dedupeKey: { in: out.map((n) => n.dedupeKey) } } });
    await this.notifications.notifyMany(this.prisma, out);
    return { candidates: out.length, sent: out.length - before };
  }
}
