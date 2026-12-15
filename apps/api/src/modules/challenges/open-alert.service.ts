import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { AppError, NotFound } from '../../common/errors';
import { PrismaService, Tx } from '../../common/prisma.service';
import { daysBetween, kstDate } from '../../common/time';
import { NotificationsService } from '../notifications/notifications.service';
import { ChallengesService } from './challenges.service';

/**
 * 오픈 예정 회차(status=upcoming) — 홈 '오픈 예정' 목록, 오픈 알림 신청, opensAt 도달 시 자동 오픈 + 신청자 앱 알림.
 * 알림은 회원·회차당 1건(dedupeKey). 외부 발송(이메일·푸시)은 하지 않는다.
 */
@Injectable()
export class OpenAlertService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('OpenAlert');
  private timer?: NodeJS.Timeout;
  constructor(private readonly prisma: PrismaService, private readonly challenges: ChallengesService, private readonly notifications: NotificationsService) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => this.openDue().catch((e) => this.logger.error(e)), 5 * 60_000);
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  /** 공개 목록: 오픈 예정 회차 (오픈일 가까운 순) */
  async upcoming() {
    const now = new Date();
    const rows = await this.prisma.challengeOffering.findMany({
      where: { status: 'upcoming', hidden: false }, include: { cert: true }, orderBy: [{ opensAt: { sort: 'asc', nulls: 'last' } }, { popularity: 'desc' }], take: 20,
    });
    return rows.map((o) => ({ ...this.challenges.view(o), opensAt: o.opensAt, openInDays: o.opensAt ? Math.max(0, daysBetween(now, o.opensAt)) : null }));
  }

  async mine(userId: string) {
    const rows = await this.prisma.openAlert.findMany({ where: { userId }, select: { offeringId: true } });
    return rows.map((r) => r.offeringId);
  }

  async subscribe(userId: string, offeringId: string) {
    const o = await this.prisma.challengeOffering.findUnique({ where: { id: offeringId } });
    if (!o || o.hidden) throw NotFound('챌린지');
    if (o.status !== 'upcoming') throw new AppError('NOT_UPCOMING', o.status === 'open' ? '이미 모집이 시작된 챌린지예요.' : '오픈 예정인 챌린지가 아니에요.');
    await this.prisma.openAlert.createMany({ data: [{ userId, offeringId }], skipDuplicates: true });
    return { offeringId, alerted: true };
  }

  async unsubscribe(userId: string, offeringId: string) {
    await this.prisma.openAlert.deleteMany({ where: { userId, offeringId } });
    return { offeringId, alerted: false };
  }

  /** 오픈 예정 → 모집 중 전환 시 신청자에게 앱 알림 (같은 트랜잭션) */
  async notifyOpened(tx: Tx, offeringId: string) {
    const o = await tx.challengeOffering.findUnique({ where: { id: offeringId }, include: { cert: { select: { name: true } } } });
    if (!o) return 0;
    const subs = await tx.openAlert.findMany({ where: { offeringId }, select: { userId: true } });
    await this.notifications.notifyMany(tx, subs.map((s) => ({
      userId: s.userId, type: 'OFFERING_OPENED', title: `${o.cert.name} ${o.round} 모집이 시작됐어요`,
      body: `알림 신청하신 챌린지가 열렸어요. 모집 마감 ${kstDate(o.recruitEnd)}`, link: `/challenges/${o.id}`, dedupeKey: `offering-open:${o.id}:${s.userId}`,
    })));
    return subs.length;
  }

  /** opensAt 이 지난 오픈 예정 회차를 모집 중으로 바꾸고 알림 (조건부 갱신 → 여러 서버·재실행에도 1회) */
  async openDue(now = new Date()) {
    const due = await this.prisma.challengeOffering.findMany({ where: { status: 'upcoming', opensAt: { lte: now } }, select: { id: true } });
    let opened = 0, notified = 0;
    for (const { id } of due) {
      await this.prisma.$transaction(async (tx) => {
        const r = await tx.challengeOffering.updateMany({ where: { id, status: 'upcoming' }, data: { status: 'open' } });
        if (r.count !== 1) return;
        opened++; notified += await this.notifyOpened(tx, id);
      });
    }
    if (opened) this.logger.log(`오픈 예정 → 모집 시작 ${opened}건, 알림 ${notified}건`);
    return { opened, notified };
  }
}
