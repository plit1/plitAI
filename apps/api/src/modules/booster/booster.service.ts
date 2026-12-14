import { Injectable } from '@nestjs/common';
import { AppError, Conflict, Forbidden, NotFound } from '../../common/errors';
import { PrismaService } from '../../common/prisma.service';
import { daysBetween, kstDate } from '../../common/time';
import { challengeIndex, competitionView, INDEX_DEFAULTS, INDEX_DISCLAIMER } from '../analytics/challenge-index';
import { XpService } from '../gamification/xp.service';
import { PolicyService } from '../policy/policy.service';
import { StudyService } from '../study/study.service';
import { BP_CHECKS, BP_MISSIONS, BP_SCALE, binOf, distribution, pctVs, phases, QUIZ_SOURCE, testScore, wdlVs } from './booster.rules';

export interface AnalyzeInput { hours: number; progress: number; answers: number[] }

/**
 * AI 부스터 분석 (데모 v3.0 /ai). 챌린지 참여 전에도 무료 기본 분석.
 * 플릿 부스터 패스(해당 회차 ACTIVE 이용권)가 있으면 상세 분석·추세·미션을 서버에서 열어준다.
 * 외부 AI 를 호출하지 않으며 결과는 "PLIT 도전 지표 (추정)" — 합격 확률이 아니다.
 */
@Injectable()
export class BoosterService {
  constructor(private readonly prisma: PrismaService, private readonly study: StudyService, private readonly xp: XpService, private readonly policy: PolicyService) {}

  private async activePass(userId: string, offeringId: string) {
    return this.prisma.boosterPass.findFirst({ where: { userId, offeringId, status: 'ACTIVE', expiresAt: { gt: new Date() } }, orderBy: { expiresAt: 'desc' }, select: { id: true, startAt: true, expiresAt: true, source: true } });
  }

  async options(userId: string) {
    const [{ values }, enrs, open, passes] = await Promise.all([
      this.policy.current(),
      this.prisma.enrollment.findMany({ where: { userId, status: { not: 'CANCELLED' } }, orderBy: { joinedAt: 'desc' }, select: { offeringId: true, plan: true } }),
      this.prisma.challengeOffering.findMany({ where: { status: 'open', hidden: false }, orderBy: [{ examDate: 'asc' }], take: 80, select: { id: true } }),
      this.prisma.boosterPass.findMany({ where: { userId, status: 'ACTIVE', expiresAt: { gt: new Date() } }, select: { offeringId: true, expiresAt: true } }),
    ]);
    const ids = [...new Set([...enrs.map((e) => e.offeringId), ...passes.map((p) => p.offeringId), ...open.map((o) => o.id)])];
    const offs = await this.prisma.challengeOffering.findMany({ where: { id: { in: ids } }, include: { cert: { select: { name: true } } } });
    const byId = new Map(offs.map((o) => [o.id, o]));
    return {
      price: values.passPrice, refundDays: values.refundDays, analysisXp: values.analysisXp, missionXp: values.missionXp,
      items: ids.map((id) => byId.get(id)).filter((o): o is NonNullable<typeof o> => !!o).map((o) => ({
        id: o.id, certId: o.certId, certName: o.cert.name, round: o.round, examDate: o.examDate, status: o.status,
        pass: passes.find((p) => p.offeringId === o.id) ? { expiresAt: passes.find((p) => p.offeringId === o.id)!.expiresAt } : null,
        plan: enrs.find((e) => e.offeringId === o.id)?.plan ?? null,
      })),
    };
  }

  private async offering(userId: string, offeringId: string) {
    const o = await this.prisma.challengeOffering.findUnique({ where: { id: offeringId }, include: { cert: { select: { id: true, name: true, field: true, subjects: true, difficulty: true, challengeType: true } } } });
    if (!o) throw NotFound('시험 회차');
    const enr = await this.prisma.enrollment.findFirst({ where: { userId, offeringId, status: { not: 'CANCELLED' } }, select: { id: true, plan: true } });
    if (o.hidden && !enr) throw NotFound('시험 회차');
    return { o, enr };
  }

  /** 같은 회차 내부 집계. 표본 미달이면 평균·분포를 내보내지 않는다 */
  private async aggregate(userId: string, offeringId: string) {
    const rows = await this.study.cohort(offeringId);
    const comp = competitionView(rows, userId, kstDate());
    const enough = comp.sample >= comp.minSample && comp.fullSample >= comp.minSample && (comp.groupAvg7 ?? 0) > 0;
    let avgProgress: number | null = null, avgQuiz: number | null = null, dist: ReturnType<typeof distribution> | null = null;
    if (enough) {
      const recs = await this.prisma.studyRecord.findMany({ where: { enrollment: { offeringId, status: { not: 'CANCELLED' }, user: { isTest: false, status: 'ACTIVE' } } }, select: { progress: true, accuracy: true } });
      avgProgress = recs.length ? Math.round(recs.reduce((a, r) => a + r.progress, 0) / recs.length) : null;
      const q = recs.filter((r) => typeof r.accuracy === 'number');
      avgQuiz = q.length >= comp.minSample ? Math.round(q.reduce((a, r) => a + (r.accuracy ?? 0), 0) / q.length) : null;
      const today = kstDate(), from7 = new Date(Date.parse(`${today}T00:00:00Z`) - 6 * 86400000).toISOString().slice(0, 10);
      const full = rows.filter((r) => r.enrolledDay <= from7).map((r) => Object.entries(r.daily).filter(([d]) => d >= from7 && d <= today).reduce((a, [, m]) => a + m, 0) / 7);
      dist = distribution(full);
    }
    return { comp, enough, avgDaily: enough ? comp.groupAvg7 : null, avgHours: enough ? Math.round(((comp.groupAvg7! * 7) / 60) * 10) / 10 : null, avgProgress, avgQuiz, dist };
  }

  private async record(enrollmentId: string | undefined) {
    if (!enrollmentId) return null;
    const snap = await this.study.snapshot(enrollmentId).catch(() => null);
    if (!snap) return null;
    return { snap, view: { avg7: Math.round(snap.w.avg7), weekMin: snap.w.weekMin, progress: Math.floor(snap.rec.progress), accuracy: snap.rec.accuracy, subjects: (snap.rec.subjects as { name: string; progress: number }[]) ?? [], daysLeft: snap.daysLeft } };
  }

  async view(userId: string, offeringId: string) {
    const { o, enr } = await this.offering(userId, offeringId);
    const [{ values }, pass, rec, agg] = await Promise.all([this.policy.current(), this.activePass(userId, offeringId), this.record(enr?.id), this.aggregate(userId, offeringId)]);
    const today = kstDate();
    const [todayDone, missionRows, hist] = await Promise.all([
      this.prisma.xpLedgerEntry.findUnique({ where: { eventKey: `ai:analysis:${userId}:${today}` }, select: { id: true } }),
      this.prisma.xpLedgerEntry.findMany({ where: { userId, sourceType: 'mission', eventKey: { in: BP_MISSIONS.map(([id]) => `ai:mission:${userId}:${offeringId}:${id}:${today}`) } }, select: { sourceId: true } }),
      pass ? this.prisma.aiAnalysis.findMany({ where: { userId, offeringId }, orderBy: { createdAt: 'desc' }, take: 4, select: { id: true, value: true, createdAt: true } }) : Promise.resolve([]),
    ]);
    const done = new Set(missionRows.map((m) => m.sourceId));
    return {
      offering: { id: o.id, round: o.round, examDate: o.examDate, status: o.status, durationDays: o.durationDays },
      cert: { id: o.cert.id, name: o.cert.name, field: o.cert.field, difficulty: o.cert.difficulty, challengeType: o.cert.challengeType },
      pass: pass ? { expiresAt: pass.expiresAt, startAt: pass.startAt, source: pass.source } : null,
      enrollment: enr ? { id: enr.id, plan: enr.plan } : null,
      record: rec?.view ?? null,
      price: values.passPrice, analysisXp: values.analysisXp, missionXp: values.missionXp,
      checks: BP_CHECKS, scale: BP_SCALE,
      agg: { sample: agg.comp.sample, fullSample: agg.comp.fullSample, minSample: agg.comp.minSample, winPct: agg.comp.winPct, enough: agg.enough, avgDaily: agg.avgDaily, avgHours: agg.avgHours, avgProgress: agg.avgProgress, avgQuiz: agg.avgQuiz },
      // 부스터 전용 (서버에서 이용권 확인 후에만 포함)
      booster: pass ? {
        phases: phases(o.cert.subjects, o.durationDays),
        weeklyGoalHours: agg.enough ? Math.max(9, Math.ceil(agg.avgHours!)) : Math.ceil(INDEX_DEFAULTS.weekRequiredMin / 60),
        ranks: agg.enough && enr ? agg.comp.ranks?.recent7 ?? null : null,
        distribution: agg.enough ? agg.dist : null,
        trend: [...hist].reverse().map((h) => ({ id: h.id, value: h.value, at: h.createdAt })),
      } : null,
      todayAnalysis: !!todayDone,
      missions: BP_MISSIONS.map(([id, title]) => ({ id, title, done: done.has(id) })),
      disclaimer: INDEX_DISCLAIMER,
    };
  }

  async analyze(userId: string, offeringId: string, input: AnalyzeInput) {
    const { o, enr } = await this.offering(userId, offeringId);
    if (!(input.hours >= 0 && input.hours <= 80)) throw new AppError('INVALID_HOURS', '주간 학습시간을 0~80시간으로 입력해주세요.');
    if (!(input.progress >= 0 && input.progress <= 100)) throw new AppError('INVALID_PROGRESS', '진도율을 0~100%로 입력해주세요.');
    if (input.answers.length !== BP_CHECKS.length || input.answers.some((a) => !Number.isInteger(a) || a < 0 || a > 3)) throw new AppError('INVALID_ANSWERS', '가벼운 테스트 5문항에 모두 답해주세요.');
    const [{ values }, rec, pass, agg] = await Promise.all([this.policy.current(), this.record(enr?.id), this.activePass(userId, offeringId), this.aggregate(userId, offeringId)]);
    const test = testScore(input.answers);
    const progress = Math.round(input.progress);
    const now = new Date();
    // 참여 중이면 내부 학습 기록(최근 7일)을 쓰고, 참여 전이면 입력값으로 계산 (집계에는 넣지 않음)
    const daily = rec ? rec.view.avg7 : Math.round((input.hours * 60) / 7);
    const idx = challengeIndex({
      avg7: daily, trendPct: rec ? rec.snap.w.trendPct : null, quizScore: test, quizSource: QUIZ_SOURCE, progress,
      daysLeft: rec ? rec.snap.daysLeft : daysBetween(now, o.examDate),
      remainingMin: rec ? Math.max(0, INDEX_DEFAULTS.requiredTotalMin - rec.snap.rec.totalMin) : Math.round(INDEX_DEFAULTS.requiredTotalMin * (1 - progress / 100)),
    });
    const basis = rec ? '챌린지 학습 기록(최근 7일) + 가벼운 테스트' : '입력값 + 가벼운 테스트 · 집계 미포함';
    const index = { label: idx.label, version: idx.version, engine: idx.engine, weights: idx.weights, usedWeights: idx.usedWeights, components: idx.components, explanation: idx.explanation };
    const out = await this.prisma.$transaction(async (tx) => {
      const row = await tx.aiAnalysis.create({ data: { userId, offeringId, enrollmentId: enr?.id ?? null, input: { hours: input.hours, progress, answers: input.answers }, testScore: test, dailyMin: daily, value: idx.value, basis, index } });
      const xp = await this.xp.award(tx, userId, [{ eventKey: `ai:analysis:${userId}:${kstDate(now)}`, sourceType: 'ai', sourceId: row.id, deltaXp: values.analysisXp }]);
      return { id: row.id, xp: xp.awarded };
    });
    const pet = await this.prisma.pet.findUnique({ where: { userId }, select: { userId: true } });
    return {
      id: out.id, xp: out.xp, noPet: !pet,
      result: {
        hours: input.hours, progress, test, daily, estimate: idx.value, basis, index, disclaimer: INDEX_DISCLAIMER,
        compare: agg.enough ? { avgDaily: agg.avgDaily, pct: pctVs(daily, agg.avgDaily), wdl: wdlVs(daily, agg.avgDaily, agg.comp.winPct), sample: agg.comp.sample } : null,
        // 부스터 전용: 지표별 확장 비교 + 분포 내 위치
        detail: pass && agg.enough ? {
          rows: [
            { label: '일평균 학습시간 (7일)', me: daily, avg: agg.avgDaily, unit: '분' },
            { label: '진도율', me: progress, avg: agg.avgProgress, unit: '%' },
            ...(rec && typeof rec.view.accuracy === 'number' ? [{ label: 'QUICK TEST 정답률', me: rec.view.accuracy, avg: agg.avgQuiz, unit: '%' }] : []),
          ].map((r) => ({ ...r, pct: pctVs(r.me, r.avg), wdl: wdlVs(r.me, r.avg, agg.comp.winPct) })),
          myBin: binOf(daily),
        } : null,
      },
    };
  }

  async mission(userId: string, offeringId: string, missionId: string) {
    await this.offering(userId, offeringId);
    if (!BP_MISSIONS.some(([id]) => id === missionId)) throw NotFound('미션');
    if (!(await this.activePass(userId, offeringId))) throw Forbidden('PASS_REQUIRED', '부스터 미션은 이 회차의 플릿 부스터 패스가 있어야 열려요.');
    const { values } = await this.policy.current();
    const r = await this.prisma.$transaction((tx) => this.xp.award(tx, userId, [{ eventKey: `ai:mission:${userId}:${offeringId}:${missionId}:${kstDate()}`, sourceType: 'mission', sourceId: missionId, deltaXp: values.missionXp }]));
    if (!r.awarded) throw Conflict('ALREADY_DONE', '오늘 이미 완료한 미션이에요.');
    const pet = await this.prisma.pet.findUnique({ where: { userId }, select: { userId: true } });
    return { xp: r.awarded, noPet: !pet };
  }
}
