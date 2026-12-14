import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppError, NotFound } from '../../common/errors';
import { PrismaService } from '../../common/prisma.service';
import raw from '../../data/certifications.raw.json';
import { AuditService } from '../admin/audit.service';
import { keywordsFor, REGIONS } from '../jobs/jobs.rules';
import { CERT_INDUSTRY_DEFAULT, INDUSTRIES } from '../startup/startup.rules';
import {
  CertLite, Ctx, DREAM_EXAMPLES, DREAM_RULES, EDU, ENGINE, EXP, GOALS, HOURS, Input, INTERESTS, logInput, MAJORS, matchDream, MBTI,
  Offering, parseInterestTags, PERIOD, prepNote, reasons, record, sanitize, score, searchBy, SEED_DATE, SOURCES, STAGE_LABEL, STATUS,
  summary, tagFor, W_DEFAULT, W_KEYS, W_LABEL, WeightKey,
} from './finder.rules';

export const EVENT_TYPES = ['entry_ai', 'entry_search', 'detail', 'challenge', 'jobs', 'startup', 'save'] as const;
const SAVED_MAX = 10;
/** 데모와 같은 표시 순서 (원본 자격 데이터 순서, 새로 추가된 자격증은 뒤로) */
const ORDER = new Map((raw as unknown as [string][]).map((r, i) => [r[0], i]));
const ord = (id: string) => ORDER.get(id) ?? 9999;

@Injectable()
export class FinderService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  /** 추천 계산에 필요한 자료를 한 번에 읽어 순수 함수용 컨텍스트로 만든다 */
  private async context(): Promise<Ctx> {
    const [certs, tagOv, jobOv, indOv, jobs] = await Promise.all([
      this.prisma.certification.findMany({
        where: { isActive: true }, orderBy: { id: 'asc' },
        select: {
          id: true, name: true, field: true, qualType: true, issuer: true, difficulty: true, tagline: true, passRule: true, challengeType: true,
          offerings: { where: { hidden: false, status: { in: ['open', 'closed', 'running'] } }, orderBy: { examDate: 'asc' }, select: { id: true, round: true, status: true, durationDays: true, freeJoined: true, premiumJoined: true } },
        },
      }),
      this.prisma.certRecTag.findMany(),
      this.prisma.certJobMap.findMany(),
      this.prisma.certIndustryMap.findMany(),
      this.prisma.jobPosting.findMany({
        where: { status: 'ACTIVE', OR: [{ expiresAt: null }, { expiresAt: { gte: new Date() } }] },
        select: { region: true, requiredCerts: true, preferredCerts: true },
      }),
    ]);
    const tags = new Map(tagOv.map((t) => [t.certId, t]));
    const jobKw = Object.fromEntries(jobOv.map((o) => [o.certId, o.keywords]));
    const ind = Object.fromEntries(indOv.map((m) => [m.certId, m.industry]));
    const indName = new Map(INDUSTRIES.map((i) => [i.code, i.name]));
    const field = new Map(certs.map((c) => [c.id, c.field]));
    const off = new Map<string, Offering>(), pop = new Map<string, number>();
    for (const c of certs) {
      const o = c.offerings.find((x) => x.status === 'open') ?? c.offerings[0];
      if (o) off.set(c.id, { id: o.id, round: o.round, status: o.status, durationDays: o.durationDays });
      pop.set(c.id, c.offerings.reduce((a, x) => a + x.freeJoined + x.premiumJoined, 0)); // 실제 참여 인원만
    }
    return {
      certs: certs.map(({ offerings: _o, ...c }) => c as CertLite).sort((a, b) => ord(a.id) - ord(b.id) || (a.id < b.id ? -1 : 1)),
      tag: (id) => tagFor(id, (tags.get(id)?.interests as Record<string, number> | null) ?? null),
      jobs: (id) => { const t = tags.get(id); return t?.jobs.length ? t.jobs : keywordsFor(id, field.get(id), jobKw); },
      startup: (id) => {
        const code = id in ind ? ind[id] : CERT_INDUSTRY_DEFAULT[id]?.industry;
        return code && indName.has(code) ? { industry: code, name: indName.get(code)! } : null;
      },
      regionJobs: (id, sido) => jobs.filter((j) => j.region === sido && (j.requiredCerts.includes(id) || j.preferredCerts.includes(id))).length,
      popularity: (id) => pop.get(id) ?? 0,
      offering: (id) => off.get(id) ?? null,
    };
  }

  private async weights(): Promise<Record<WeightKey, number>> {
    const v = await this.prisma.finderWeightVersion.findFirst({ orderBy: { createdAt: 'desc' } });
    return { ...W_DEFAULT, ...((v?.weights as Partial<Record<WeightKey, number>>) ?? {}) };
  }

  options() {
    return {
      interests: INTERESTS, goals: GOALS, majors: MAJORS, edu: EDU, status: STATUS, hours: HOURS.map(([v, l]) => [v, l]),
      period: PERIOD.map(([v, l]) => [v, l]), exp: EXP, mbti: MBTI, regions: REGIONS, weightLabels: W_LABEL,
      dreamExamples: DREAM_EXAMPLES, dreamSupported: DREAM_RULES.map((r) => r.title), engine: ENGINE,
    };
  }

  async dream(q: string) {
    const rule = matchDream(q);
    if (!rule) return { query: q, roadmap: null, supported: DREAM_RULES.map((r) => r.title) };
    const ctx = await this.context();
    const byId = new Map(ctx.certs.map((c) => [c.id, c]));
    return {
      query: q, supported: DREAM_RULES.map((r) => r.title),
      roadmap: {
        title: rule.title,
        steps: rule.steps.filter((s) => byId.has(s.certId)).map((s) => {
          const c = byId.get(s.certId)!;
          return { stage: s.stage, stageLabel: STAGE_LABEL[s.stage], reason: s.reason, need: s.need, use: s.use, cert: { id: c.id, name: c.name, field: c.field, difficulty: c.difficulty, challengeType: c.challengeType }, offering: ctx.offering(c.id) };
        }),
      },
    };
  }

  async search(q: string) {
    const ctx = await this.context();
    const items = ctx.certs.map((c) => ({ c, by: searchBy(c, q, ctx) })).filter((x) => x.by).slice(0, 12)
      .map(({ c, by }) => ({ by, record: record(c, ctx) }));
    return { items };
  }

  private async compute(raw: Input) {
    const ctx = await this.context();
    const inp = sanitize(raw, REGIONS, new Set(ctx.certs.map((c) => c.id)));
    const r = score(inp, await this.weights(), ctx);
    const byId = new Map(ctx.certs.map((c) => [c.id, c]));
    const top = r.top.map((row) => {
      const rec = record(byId.get(row.id)!, ctx);
      return { ...rec, score: row.score, parts: row.parts, eligWarn: !!row.meta.eligWarn, reasons: reasons(row, inp, r, rec), prepNote: prepNote(rec, inp) };
    });
    return { inp, r, top };
  }

  async recommend(raw: Input) {
    const { inp, r, top } = await this.compute(raw);
    const run = await this.prisma.recommendationRun.create({
      data: { engine: r.engine, weights: r.eff, input: logInput(inp), starter: r.starter, top: r.top.map((x) => ({ id: x.id, score: x.score, parts: x.parts })) },
    });
    return { runId: run.id, engine: r.engine, starter: r.starter, noMatch: r.noMatch, eff: r.eff, summary: summary(inp), mbti: inp.mbti || null, input: inp, top };
  }

  async event(type: string, runId?: string, certId?: string) {
    await this.prisma.recommendationEvent.create({ data: { type, runId: runId ?? null, certId: certId ?? null } });
    return { ok: true };
  }

  // ───── 회원 저장 (선택) ─────
  async saved(userId: string) {
    const rows = await this.prisma.savedRecommendation.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: SAVED_MAX });
    const names = new Map((await this.prisma.certification.findMany({ select: { id: true, name: true } })).map((c) => [c.id, c.name]));
    const ctx = await this.context();
    return {
      items: rows.map((s) => ({
        id: s.id, at: s.createdAt, summary: s.summary, engine: s.engine, input: s.input,
        top: (s.top as { id: string; score: number }[]).map((t) => ({ ...t, name: names.get(t.id) ?? t.id, offeringId: ctx.offering(t.id)?.id ?? null })),
      })),
    };
  }

  /** 저장 시 서버에서 다시 계산한다 (클라이언트가 보낸 순위·점수는 쓰지 않음) */
  async save(userId: string, raw: Input) {
    const { inp, r } = await this.compute(raw);
    const s = await this.prisma.$transaction(async (tx) => {
      const created = await tx.savedRecommendation.create({ data: { userId, input: inp as unknown as Prisma.InputJsonValue, summary: summary(inp), engine: r.engine, top: r.top.map((x) => ({ id: x.id, score: x.score })) } });
      const old = await tx.savedRecommendation.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, skip: SAVED_MAX, select: { id: true } });
      if (old.length) await tx.savedRecommendation.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
      return created;
    });
    await this.event('save');
    return { id: s.id };
  }

  async removeSaved(userId: string, id?: string) {
    const { count } = await this.prisma.savedRecommendation.deleteMany({ where: { userId, ...(id ? { id } : {}) } });
    if (id && !count) throw NotFound('저장한 추천 결과');
    return { deleted: count };
  }

  // ───── 관리자 ─────
  async admin() {
    const [ctx, w, logs, counts, wHist] = await Promise.all([
      this.context(), this.weights(),
      this.prisma.recommendationRun.findMany({ orderBy: { createdAt: 'desc' }, take: 15 }),
      this.prisma.recommendationEvent.groupBy({ by: ['type'], _count: { _all: true } }),
      this.prisma.finderWeightVersion.findMany({ orderBy: { createdAt: 'desc' }, take: 5, select: { weights: true, createdAt: true } }),
    ]);
    const runs = await this.prisma.recommendationRun.count();
    const tagOv = new Set((await this.prisma.certRecTag.findMany({ select: { certId: true } })).map((t) => t.certId));
    const names = new Map(ctx.certs.map((c) => [c.id, c.name]));
    return {
      engine: ENGINE, seedDate: SEED_DATE, weights: w, defaults: W_DEFAULT, labels: W_LABEL, weightHistory: wHist, interests: INTERESTS,
      certs: ctx.certs.map((c) => {
        const rec = record(c, ctx);
        return { ...rec, interestWeights: ctx.tag(c.id).i, customized: tagOv.has(c.id) };
      }),
      metrics: { runs, ...Object.fromEntries(counts.map((c) => [c.type, c._count._all])) },
      logs: logs.map((l) => ({
        at: l.createdAt, engine: l.engine, weights: l.weights, input: l.input, starter: l.starter,
        top: (l.top as { id: string; score: number; parts: Record<string, number> }[]).map((t) => ({ ...t, name: names.get(t.id) ?? t.id })),
      })),
      sources: SOURCES.map((s) => ({ ...s, status: 'NOT_CONFIGURED' })),
    };
  }

  async setWeights(adminId: string, weights: Record<WeightKey, number>, ip?: string) {
    const v = Object.fromEntries(W_KEYS.map((k) => [k, Math.max(0, Math.min(100, Math.round(Number(weights[k]) || 0)))])) as Record<WeightKey, number>;
    if (W_KEYS.every((k) => v[k] === 0)) throw new AppError('INVALID_WEIGHTS', '가중치 합계가 0 이면 추천할 수 없어요.');
    const before = await this.weights();
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.finderWeightVersion.create({ data: { weights: v, createdBy: adminId } });
      await this.audit.log(tx, { actorId: adminId, action: 'FINDER_WEIGHTS_UPDATE', targetType: 'FinderWeightVersion', targetId: row.id, before, after: v, ip });
      return { weights: v };
    });
  }

  async setCert(adminId: string, certId: string, body: { interests: string; jobs: string } | null, ip?: string) {
    if (!(await this.prisma.certification.findUnique({ where: { id: certId }, select: { id: true } }))) throw NotFound('자격증');
    return this.prisma.$transaction(async (tx) => {
      if (!body) {
        await tx.certRecTag.deleteMany({ where: { certId } });
        await this.audit.log(tx, { actorId: adminId, action: 'FINDER_TAG_RESET', targetType: 'Certification', targetId: certId, ip });
        return { certId, reset: true };
      }
      const interests = parseInterestTags(body.interests);
      const jobs = body.jobs.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 10).map((x) => x.slice(0, 30));
      await tx.certRecTag.upsert({ where: { certId }, create: { certId, interests, jobs, updatedBy: adminId }, update: { interests, jobs, updatedBy: adminId } });
      await this.audit.log(tx, { actorId: adminId, action: 'FINDER_TAG_UPDATE', targetType: 'Certification', targetId: certId, after: { interests, jobs }, ip });
      return { certId, interests, jobs };
    });
  }
}
