import { HttpStatus, Injectable } from '@nestjs/common';
import { AuthProvider, ConsentType, Prisma, User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { ReferralService } from '../referral/referral.service';
import { referralCode, randomToken, sha256 } from '../../common/crypto';
import { AppError, Conflict } from '../../common/errors';
import { PrismaService, Tx } from '../../common/prisma.service';
import { PointsService } from '../points/points.service';
import { PolicyService } from '../policy/policy.service';
import { MailService } from './mail.service';
import { SignupDto } from './auth.dto';

export const REQUIRED_CONSENTS: ConsentType[] = ['TERMS', 'PRIVACY', 'AGE_14'];
export const CONSENT_VERSION = '2026-11-v1';
const BCRYPT_ROUNDS = 12;
// 존재하지 않는 계정에도 같은 비용의 비교를 수행해 응답 시간으로 계정 존재 여부가 드러나지 않게 함
const DUMMY_HASH = bcrypt.hashSync('plit-dummy-password', BCRYPT_ROUNDS);

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService, private readonly points: PointsService, private readonly policy: PolicyService, private readonly mail: MailService, private readonly referral: ReferralService) {}

  async signup(dto: SignupDto, meta: { ip?: string; ua?: string } = {}): Promise<User> {
    const missing = REQUIRED_CONSENTS.filter((c) => !dto.consents.includes(c));
    if (missing.length) throw new AppError('CONSENT_REQUIRED', '필수 약관에 동의해주세요.', HttpStatus.BAD_REQUEST, { missing });
    const email = dto.email.trim().toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email } })) throw Conflict('EMAIL_TAKEN', '이미 가입된 이메일이에요.');
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const referrer = dto.referralCode ? await tx.user.findUnique({ where: { referralCode: dto.referralCode.toUpperCase() } }) : null;
        const usable = referrer && referrer.status === 'ACTIVE' ? referrer : null;
        const user = await this.createUser(tx, { email, passwordHash, nickname: dto.nickname.trim(), referredById: usable?.id }, dto.consents);
        await tx.authIdentity.create({ data: { userId: user.id, provider: 'EMAIL', providerUserId: email, email } });
        if (usable) await this.referral.attribute(tx, user, usable, meta, dto.inviteOfferingId);
        return user;
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw Conflict('EMAIL_TAKEN', '이미 가입된 이메일이에요.');
      throw e;
    }
  }

  /** 공통 회원 생성: 추천코드 발급, 동의 이력, 가입 축하 포인트 */
  async createUser(tx: Tx, data: { email?: string | null; passwordHash?: string | null; nickname: string; referredById?: string; emailVerified?: boolean }, consents: ConsentType[]) {
    const { values } = await this.policy.current(tx);
    let user: User | null = null;
    for (let i = 0; i < 5 && !user; i++) {
      const code = referralCode();
      if (await tx.user.findUnique({ where: { referralCode: code } })) continue;
      user = await tx.user.create({ data: { email: data.email ?? null, passwordHash: data.passwordHash ?? null, nickname: data.nickname, referralCode: code, referredById: data.referredById, emailVerified: data.emailVerified ?? false } });
    }
    if (!user) throw new Error('추천코드 생성 실패');
    const all: ConsentType[] = ['TERMS', 'PRIVACY', 'AGE_14', 'MARKETING', 'STUDY_DATA_ANALYTICS'];
    await tx.userConsent.createMany({ data: all.map((type) => ({ userId: user!.id, type, version: CONSENT_VERSION, agreed: consents.includes(type) })) });
    if (values.welcomePoints > 0) {
      await this.points.post(tx, { userId: user.id, type: 'EARN', amount: values.welcomePoints, reason: '가입 축하 포인트', dedupeKey: `welcome:${user.id}`, refType: 'USER', refId: user.id });
    }
    return user;
  }

  /**
   * 로그인 상태에서 비밀번호 변경. 임시 비밀번호(passwordChangeRequired) 해제.
   * 모든 기기의 로그인(refresh 토큰)을 끊어 다시 로그인하게 한다. 관리자 계정은 감사 로그.
   */
  async changePassword(userId: string, current: string, next: string, ip?: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.passwordHash) throw new AppError('NO_PASSWORD', '소셜 로그인 계정은 비밀번호를 바꿀 수 없어요.');
    if (!(await bcrypt.compare(current, user.passwordHash))) throw new AppError('WRONG_PASSWORD', '현재 비밀번호가 맞지 않아요.', HttpStatus.UNAUTHORIZED);
    if (current === next) throw new AppError('SAME_PASSWORD', '새 비밀번호는 지금과 달라야 해요.');
    if (user.email && next.toLowerCase().includes(user.email.split('@')[0].toLowerCase())) throw new AppError('WEAK_PASSWORD', '이메일 아이디가 들어간 비밀번호는 사용할 수 없어요.');
    const passwordHash = await bcrypt.hash(next, BCRYPT_ROUNDS);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { passwordHash, passwordChangeRequired: false } });
      await tx.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
      if (user.role !== 'USER') await tx.adminAuditLog.create({ data: { actorId: userId, action: 'PASSWORD_CHANGE', targetType: 'User', targetId: userId, after: { forced: user.passwordChangeRequired }, ip } });
    });
    return { changed: true, reloginRequired: true };
  }

  async validateLogin(emailRaw: string, password: string): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { email: emailRaw.trim().toLowerCase() } });
    const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !user.passwordHash || !ok) throw new AppError('INVALID_CREDENTIALS', '이메일 또는 비밀번호가 맞지 않아요.', HttpStatus.UNAUTHORIZED);
    if (user.status === 'SUSPENDED') throw new AppError('ACCOUNT_SUSPENDED', '이용이 제한된 계정이에요.', HttpStatus.FORBIDDEN);
    if (user.status !== 'ACTIVE') throw new AppError('INVALID_CREDENTIALS', '이메일 또는 비밀번호가 맞지 않아요.', HttpStatus.UNAUTHORIZED);
    return user;
  }

  /** 계정 존재 여부와 무관하게 동일 응답 (계정 열거 방지) */
  async requestPasswordReset(emailRaw: string) {
    const user = await this.prisma.user.findUnique({ where: { email: emailRaw.trim().toLowerCase() } });
    if (!user || user.status !== 'ACTIVE') return;
    const token = randomToken(32);
    await this.prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 30 * 60000) } });
    await this.mail.send(user.email!, '[PLIT] 비밀번호 재설정 안내', `아래 링크에서 30분 안에 비밀번호를 재설정해주세요.\n/reset-password?token=${token}`);
  }

  async confirmPasswordReset(token: string, password: string) {
    const row = await this.prisma.passwordResetToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!row || row.usedAt || row.expiresAt < new Date()) throw new AppError('INVALID_RESET_TOKEN', '링크가 만료되었거나 이미 사용되었어요.');
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await this.prisma.$transaction([
      this.prisma.passwordResetToken.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
      this.prisma.user.update({ where: { id: row.userId }, data: { passwordHash } }),
      this.prisma.refreshToken.updateMany({ where: { userId: row.userId, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
  }

  /**
   * 소셜 로그인: (provider, providerUserId) 로 기존 연결 조회 → 없으면 신규 가입.
   * 같은 이메일의 기존 계정이 있어도 자동 병합하지 않는다 (계정 탈취 방지) → 로그인 후 '계정 연결'로만 병합.
   */
  async loginWithIdentity(provider: AuthProvider, profile: { providerUserId: string; email?: string | null; nickname?: string | null }, consents: ConsentType[], invite: { ref?: string; offeringId?: string; ip?: string; ua?: string } = {}) {
    const found = await this.prisma.authIdentity.findUnique({ where: { provider_providerUserId: { provider, providerUserId: profile.providerUserId } }, include: { user: true } });
    if (found) {
      if (found.user.status !== 'ACTIVE') throw new AppError('ACCOUNT_UNAVAILABLE', '이용할 수 없는 계정이에요.', HttpStatus.FORBIDDEN);
      return { user: found.user, created: false };
    }
    const email = profile.email?.toLowerCase() ?? null;
    if (email && (await this.prisma.user.findUnique({ where: { email } }))) {
      throw Conflict('EMAIL_LINK_REQUIRED', '이미 같은 이메일로 가입된 계정이 있어요. 기존 계정으로 로그인한 뒤 마이페이지에서 계정을 연결해주세요.');
    }
    const missing = REQUIRED_CONSENTS.filter((c) => !consents.includes(c));
    if (missing.length) throw new AppError('CONSENT_REQUIRED', '필수 약관에 동의해주세요.', HttpStatus.BAD_REQUEST, { missing });
    const user = await this.prisma.$transaction(async (tx) => {
      // 소셜로 처음 가입할 때도 이메일 가입과 같은 규칙으로 추천 귀속 (정지 계정 코드는 무시, 기존 회원 로그인에는 적용 안 함)
      const referrer = invite.ref ? await tx.user.findUnique({ where: { referralCode: invite.ref.toUpperCase() } }) : null;
      const usable = referrer && referrer.status === 'ACTIVE' ? referrer : null;
      const u = await this.createUser(tx, { email, nickname: (profile.nickname || '플릿러').slice(0, 12), emailVerified: !!email, referredById: usable?.id }, consents);
      await tx.authIdentity.create({ data: { userId: u.id, provider, providerUserId: profile.providerUserId, email } });
      if (usable) await this.referral.attribute(tx, u, usable, { ip: invite.ip, ua: invite.ua }, invite.offeringId);
      return u;
    });
    return { user, created: true };
  }

  async listIdentities(userId: string) {
    return this.prisma.authIdentity.findMany({ where: { userId }, select: { provider: true, email: true, createdAt: true }, orderBy: { createdAt: 'asc' } });
  }

  /** 연결 해제: 이메일 로그인은 해제 불가, 소셜은 다른 로그인 수단이 남아 있어야 함 */
  async unlinkIdentity(userId: string, provider: AuthProvider) {
    if (provider === 'EMAIL') throw new AppError('CANNOT_UNLINK_EMAIL', '이메일 로그인은 해제할 수 없어요.');
    const all = await this.prisma.authIdentity.findMany({ where: { userId } });
    const target = all.find((i) => i.provider === provider);
    if (!target) throw new AppError('NOT_LINKED', '연결되지 않은 계정이에요.', HttpStatus.NOT_FOUND);
    if (all.length <= 1) throw new AppError('LAST_LOGIN_METHOD', '마지막 로그인 수단은 해제할 수 없어요. 다른 계정을 먼저 연결해주세요.');
    await this.prisma.authIdentity.delete({ where: { id: target.id } });
  }

  async linkIdentity(userId: string, provider: AuthProvider, providerUserId: string, email?: string | null) {
    const found = await this.prisma.authIdentity.findUnique({ where: { provider_providerUserId: { provider, providerUserId } } });
    if (found && found.userId !== userId) throw Conflict('IDENTITY_IN_USE', '이미 다른 PLIT 계정에 연결된 소셜 계정이에요.');
    if (found) return found;
    if (await this.prisma.authIdentity.findFirst({ where: { userId, provider } })) throw Conflict('PROVIDER_ALREADY_LINKED', '이미 같은 종류의 소셜 계정이 연결되어 있어요.');
    return this.prisma.authIdentity.create({ data: { userId, provider, providerUserId, email: email ?? null } });
  }
}
