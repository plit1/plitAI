import { Injectable, Logger } from '@nestjs/common';
import { AppError, NotFound } from '../../common/errors';
import { PrismaService } from '../../common/prisma.service';
import { addDays, kstDate } from '../../common/time';
import { ChallengesService } from '../challenges/challenges.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PASS_GRACE_DAYS, PaymentsService } from '../payments/payments.service';
import { AuditService } from './audit.service';

/**
 * 시험 연기·취소 (데모 v3.0: "시험 연기 시 이용 기간이 연장되고, 시험 취소 시 이용권 취소·전액 환불돼요")
 * - 연기: 시험일 변경 + 유효한 이용권 만료일을 새 시험일 + 유예 기간으로 연장 (앞당겨져도 이미 산 기간은 줄이지 않음)
 * - 취소: 회차 취소 → 결제 이용권은 전액 환불(결제사 취소), 관리자 지급 이용권은 회수 → 참여자·보유자 알림
 * 모든 기간 변경은 PassAdjustment(append-only) + 감사 로그에 남긴다.
 */
@Injectable()
export class OfferingScheduleService {
  private readonly logger = new Logger(OfferingScheduleService.name);
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly payments: PaymentsService, private readonly challenges: ChallengesService, private readonly notifications: NotificationsService) {}

  async reschedule(actorId: string, offeringId: string, examDate: Date, reason: string, ip?: string) {
    return this.prisma.$transaction(async (tx) => {
      const o = await tx.challengeOffering.findUnique({ where: { id: offeringId }, include: { cert: true } });
      if (!o) throw NotFound('챌린지');
      if (o.status === 'cancelled' || o.status === 'ended') throw new AppError('OFFERING_CLOSED', '취소·종료된 회차는 시험일을 바꿀 수 없어요.');
      if (examDate.getTime() === o.examDate.getTime()) throw new AppError('SAME_EXAM_DATE', '지금과 같은 시험일이에요.');
      if (examDate < o.recruitEnd) throw new AppError('EXAM_BEFORE_RECRUIT_END', '시험일은 모집 마감일 이후여야 해요.');
      await tx.challengeOffering.update({ where: { id: offeringId }, data: { examDate } });
      const newExpires = addDays(examDate, PASS_GRACE_DAYS);
      const passes = await tx.boosterPass.findMany({ where: { offeringId, status: 'ACTIVE' } });
      let extended = 0;
      for (const p of passes) {
        if (newExpires <= p.expiresAt) continue; // 이미 산 기간은 줄이지 않는다
        const { count } = await tx.boosterPass.updateMany({ where: { id: p.id, expiresAt: p.expiresAt }, data: { expiresAt: newExpires } });
        if (!count) continue;
        await tx.passAdjustment.create({ data: { passId: p.id, offeringId, kind: 'POSTPONE', beforeExpiresAt: p.expiresAt, afterExpiresAt: newExpires, reason, actorId } });
        extended++;
      }
      const userIds = await this.affectedUsers(tx, offeringId);
      const label = `${o.cert.name} ${o.round}`;
      const notified = await this.notifications.notifyMany(tx, userIds.map((userId) => ({
        userId, type: 'OFFERING_RESCHEDULED', title: `${label} 시험일이 바뀌었어요`,
        body: `시험일 ${kstDate(o.examDate)} → ${kstDate(examDate)}.${extended ? ` 부스터 이용 기간이 ${kstDate(newExpires)}까지 연장됐어요.` : ''} 사유: ${reason}`,
        link: `/challenges/${offeringId}`, dedupeKey: `offering-resched:${offeringId}:${examDate.toISOString()}:${userId}`,
      })));
      await this.audit.log(tx, { actorId, action: 'OFFERING_RESCHEDULE', targetType: 'ChallengeOffering', targetId: offeringId, before: { examDate: o.examDate }, after: { examDate, reason, passesExtended: extended, passExpiresAt: newExpires, notified }, ip });
      return { examDate, passesExtended: extended, passExpiresAt: newExpires, notified };
    });
  }

  /** 회차 취소 + 이용권 전액 환불. 결제사 오류로 실패한 주문은 목록으로 돌려주고, 다시 실행하면 남은 것만 처리한다 */
  async cancel(actorId: string, offeringId: string, reason: string, ip?: string) {
    const o = await this.prisma.challengeOffering.findUnique({ where: { id: offeringId }, include: { cert: true } });
    if (!o) throw NotFound('챌린지');
    const label = `${o.cert.name} ${o.round}`;
    await this.prisma.$transaction(async (tx) => {
      if (o.status === 'cancelled') return;
      await tx.challengeOffering.update({ where: { id: offeringId }, data: { status: 'cancelled' } });
      await this.audit.log(tx, { actorId, action: 'OFFERING_CANCEL', targetType: 'ChallengeOffering', targetId: offeringId, before: { status: o.status }, after: { status: 'cancelled', reason }, ip });
    });

    const passes = await this.prisma.boosterPass.findMany({ where: { offeringId, status: 'ACTIVE' }, include: { order: true } });
    const refunded: string[] = [], failed: string[] = []; let revoked = 0;
    for (const p of passes) {
      if (p.order && p.order.status === 'PAID') {
        try {
          await this.payments.refund(p.order.id, { reason: `회차 취소 · ${reason}`, actor: actorId, adminId: actorId, ip });
          await this.prisma.passAdjustment.create({ data: { passId: p.id, offeringId, kind: 'CANCEL', beforeExpiresAt: p.expiresAt, afterExpiresAt: new Date(), reason: `전액 환불 · ${reason}`, actorId } });
          refunded.push(p.order.orderNo);
        } catch (e) {
          this.logger.warn(`회차 취소 환불 실패 ${p.order.orderNo}: ${String(e)}`);
          failed.push(p.order.orderNo);
        }
      } else if (!p.order) {
        // 관리자 지급 이용권: 결제가 없으므로 회수만
        await this.prisma.$transaction(async (tx) => {
          const { count } = await tx.boosterPass.updateMany({ where: { id: p.id, status: 'ACTIVE' }, data: { status: 'REVOKED', revokedAt: new Date() } });
          if (!count) return;
          await this.challenges.downgradeToFree(tx, p.id, `회차 취소 · ${reason}`);
          await tx.passAdjustment.create({ data: { passId: p.id, offeringId, kind: 'CANCEL', beforeExpiresAt: p.expiresAt, afterExpiresAt: new Date(), reason: `회수(관리자 지급) · ${reason}`, actorId } });
          await this.audit.log(tx, { actorId, action: 'PASS_REVOKE', targetType: 'BoosterPass', targetId: p.id, before: { status: 'ACTIVE' }, after: { status: 'REVOKED', reason: `회차 취소 · ${reason}` }, ip });
        });
        revoked++;
      }
    }
    const userIds = await this.affectedUsers(this.prisma, offeringId);
    const notified = await this.notifications.notifyMany(this.prisma, userIds.map((userId) => ({
      userId, type: 'OFFERING_CANCELLED', title: `${label} 회차가 취소됐어요`,
      body: `사유: ${reason}. 플릿 부스터 패스를 구매했다면 전액 환불돼요(결제 수단에 따라 3~5영업일).`,
      link: '/my/passes', dedupeKey: `offering-cancel:${offeringId}:${userId}`,
    })));
    return { status: 'cancelled', refunded, failed, revoked, notified };
  }

  /** 참여자(진행 중) + 이용권 보유자 */
  private async affectedUsers(db: Pick<PrismaService, 'enrollment' | 'boosterPass'>, offeringId: string) {
    const [e, p] = await Promise.all([
      db.enrollment.findMany({ where: { offeringId, status: 'ACTIVE' }, select: { userId: true } }),
      db.boosterPass.findMany({ where: { offeringId }, select: { userId: true } }),
    ]);
    return [...new Set([...e, ...p].map((r) => r.userId))];
  }
}
