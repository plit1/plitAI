import { Injectable } from '@nestjs/common';
import { ExamYn, Prisma } from '@prisma/client';
import { AppError, NotFound } from '../../common/errors';
import { maskTail, openPii, sealPii } from '../../common/pii';
import { PrismaService } from '../../common/prisma.service';
import { daysBetween, kstDate } from '../../common/time';
import { EXAM_INFO_CONSENT_VERSION, EXAM_NO_PURPOSE, examPhase, examStages, examStatus, officialSite, validateExamNo } from './exam-info.rules';

type HistoryItem = { at: string; action: 'REGISTER' | 'UPDATE' | 'REVEAL'; note: string };
export interface SaveInput { examNo: string; applied?: ExamYn; ticket?: ExamYn; consent?: boolean }

@Injectable()
export class ExamInfoService {
  constructor(private readonly prisma: PrismaService) {}

  private async enrollmentOf(userId: string, enrollmentId: string) {
    const e = await this.prisma.enrollment.findUnique({
      where: { id: enrollmentId },
      include: { offering: { include: { cert: true } }, verification: { select: { status: true } } },
    });
    if (!e || e.userId !== userId) throw NotFound('참여 기록');
    return e;
  }

  private stageOf(cert: { id: string; qualType: string }, stage: string) {
    const stages = examStages(cert);
    const i = stages.findIndex((s) => s.key === stage);
    if (i < 0) throw new AppError('INVALID_STAGE', '시험 단계를 확인해주세요.');
    return { stage: stages[i], final: i === stages.length - 1 };
  }

  /** 단계별 시험정보 — 수험번호는 마스킹 값만 */
  async view(userId: string, enrollmentId: string) {
    const e = await this.enrollmentOf(userId, enrollmentId);
    const { offering } = e, cert = offering.cert, now = new Date();
    const [regs, round] = await Promise.all([
      this.prisma.examRegistration.findMany({ where: { enrollmentId } }),
      // 첫 단계 일정: 같은 자격증·같은 시험일(KST)의 공식 회차 정보
      this.prisma.examRound.findMany({ where: { certId: cert.id, examDate: { gte: new Date(offering.examDate.getTime() - 86400000), lte: new Date(offering.examDate.getTime() + 86400000) } } })
        .then((rs) => rs.find((r) => kstDate(r.examDate) === kstDate(offering.examDate)) ?? null),
    ]);
    const din = (d: Date | null | undefined) => (d ? daysBetween(now, d) : null);
    const stages = examStages(cert).map((s, i, all) => {
      const first = i === 0, final = i === all.length - 1;
      const examDate = first ? offering.examDate : null;
      const applyStart = first ? round?.applyStart ?? null : null, applyEnd = first ? round?.applyEnd ?? null : null, announce = first ? round?.resultDate ?? null : null;
      const phase = examPhase({ examIn: din(examDate), applyStartIn: din(applyStart), applyEndIn: din(applyEnd), announceIn: din(announce) });
      const reg = regs.find((r) => r.stage === s.key) ?? null;
      return {
        key: s.key, label: s.label, final,
        examDate, examSource: first ? '회차 시험일' : null, applyStart, applyEnd, announce,
        scheduleSource: first && round ? (round.source === 'QNET_API' ? '공공데이터' : '운영자 입력') : null,
        examIn: din(examDate), phase,
        status: examStatus(!!reg, final, phase, e.verification?.status ?? null),
        reg: reg && {
          masked: reg.examNoMasked, applied: reg.applied, ticket: reg.ticket, consentVersion: reg.consentVersion, updatedAt: reg.updatedAt,
          history: (reg.history as unknown as HistoryItem[]).filter((h) => h.action !== 'REVEAL'),
        },
      };
    });
    return {
      enrollmentId, cert: { id: cert.id, name: cert.name, issuer: cert.issuer }, round: offering.round, plan: e.plan,
      officialSite: officialSite(cert.issuer), method: 'NONE', consentVersion: EXAM_INFO_CONSENT_VERSION,
      verification: e.verification?.status ?? null, locked: e.verification?.status === 'APPROVED',
      stages,
    };
  }

  async save(userId: string, enrollmentId: string, stageKey: string, input: SaveInput) {
    const e = await this.enrollmentOf(userId, enrollmentId);
    const { stage } = this.stageOf(e.offering.cert, stageKey);
    if (e.verification?.status === 'APPROVED') throw new AppError('EXAM_INFO_LOCKED', '합격 인증이 끝나 수정할 수 없어요.');
    const v = validateExamNo(input.examNo);
    if (!v.ok) throw new AppError('INVALID_EXAM_NO', v.error);
    const prev = await this.prisma.examRegistration.findUnique({ where: { enrollmentId_stage: { enrollmentId, stage: stage.key } } });
    if (!prev && input.consent !== true) throw new AppError('CONSENT_REQUIRED', '수험번호 수집·이용 안내에 동의해주세요.');
    const at = new Date();
    const data = { examNoEnc: sealPii(EXAM_NO_PURPOSE, v.value), examNoMasked: maskTail(v.value), applied: input.applied ?? prev?.applied ?? 'UNKNOWN', ticket: input.ticket ?? prev?.ticket ?? 'UNKNOWN' };
    const item: HistoryItem = { at: at.toISOString(), action: prev ? 'UPDATE' : 'REGISTER', note: prev ? '응시정보 수정' : `${stage.label} 수험번호 등록` };
    if (prev) {
      await this.prisma.examRegistration.update({ where: { id: prev.id }, data: { ...data, history: [...(prev.history as unknown as HistoryItem[]), item] as unknown as Prisma.InputJsonValue } });
    } else {
      await this.prisma.examRegistration.create({ data: { ...data, userId, enrollmentId, stage: stage.key, consentVersion: EXAM_INFO_CONSENT_VERSION, consentAt: at, history: [item] as unknown as Prisma.InputJsonValue } });
    }
    return this.view(userId, enrollmentId);
  }

  /** 본인 확인용 번호 보기 — 열람 기록만 남기고 번호는 기록하지 않음 */
  async reveal(userId: string, enrollmentId: string, stageKey: string) {
    const e = await this.enrollmentOf(userId, enrollmentId);
    const { stage } = this.stageOf(e.offering.cert, stageKey);
    const reg = await this.prisma.examRegistration.findUnique({ where: { enrollmentId_stage: { enrollmentId, stage: stage.key } } });
    if (!reg) throw NotFound('수험번호');
    const item: HistoryItem = { at: new Date().toISOString(), action: 'REVEAL', note: '번호 보기' };
    await this.prisma.examRegistration.update({ where: { id: reg.id }, data: { history: [...(reg.history as unknown as HistoryItem[]), item] as unknown as Prisma.InputJsonValue } });
    return { examNo: openPii(EXAM_NO_PURPOSE, reg.examNoEnc) };
  }

  async remove(userId: string, enrollmentId: string, stageKey: string) {
    const e = await this.enrollmentOf(userId, enrollmentId);
    const { stage } = this.stageOf(e.offering.cert, stageKey);
    if (e.verification?.status === 'APPROVED') throw new AppError('EXAM_INFO_LOCKED', '합격 인증이 끝나 삭제할 수 없어요.');
    const r = await this.prisma.examRegistration.deleteMany({ where: { enrollmentId, stage: stage.key, userId } });
    if (!r.count) throw NotFound('수험번호');
    return this.view(userId, enrollmentId);
  }

  /** 내 챌린지 목록용 요약 (데모 exListState) */
  async summary(userId: string) {
    const regs = await this.prisma.examRegistration.findMany({ where: { userId }, select: { enrollmentId: true } });
    const by: Record<string, number> = {};
    for (const r of regs) by[r.enrollmentId] = (by[r.enrollmentId] ?? 0) + 1;
    return by;
  }
}
