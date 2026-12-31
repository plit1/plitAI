import { HttpStatus, Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { randomUUID } from 'crypto';
import { AppError, NotFound } from '../../common/errors';
import { PrismaService } from '../../common/prisma.service';
import { OBJECT_STORAGE, ObjectStorage } from '../../common/storage/storage';
import { ATTACH_RULES, cleanName, EXT, sniffAttachment, stripMetadata } from './attachment.rules';

export type AttachmentView = { id: string; name: string; type: string; size: number; isImage: boolean };
const view = (a: { id: string; name: string; type: string; size: number }): AttachmentView => ({ id: a.id, name: a.name, type: a.type, size: a.size, isImage: a.type.startsWith('image/') });

/** 게시글 첨부 (커뮤니티·스터디룸 자료). 파일은 비공개 저장소, 내려받기는 글을 볼 수 있는 회원만 (D-076) */
@Injectable()
export class AttachmentsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Attachments');
  private timer?: NodeJS.Timeout;
  constructor(private readonly prisma: PrismaService, @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => this.purge().catch((e) => this.logger.error(e)), 60 * 60_000); // 1시간마다 정리
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  /** 업로드: 크기·형식(시그니처)·하루 한도 → 메타데이터 제거 → 저장. 글 연결 전 상태 */
  async upload(userId: string, buf: Buffer, originalName?: string) {
    if (buf.length === 0 || buf.length > ATTACH_RULES.maxBytes) throw new AppError('FILE_SIZE', `${ATTACH_RULES.maxBytes / 1024 / 1024}MB 이하 파일만 올릴 수 있어요.`);
    const type = sniffAttachment(buf);
    if (!type) throw new AppError('FILE_TYPE', 'JPG, PNG, PDF 파일만 올릴 수 있어요.');
    const clean = stripMetadata(type, buf);
    if (!clean) throw new AppError('FILE_BROKEN', '파일을 읽을 수 없어요. 다른 파일로 시도해 주세요.');
    const since = new Date(Date.now() - 24 * 3600_000);
    if ((await this.prisma.postAttachment.count({ where: { uploaderId: userId, createdAt: { gte: since } } })) >= ATTACH_RULES.perDay) {
      throw new AppError('UPLOAD_RATE', `첨부는 하루 ${ATTACH_RULES.perDay}개까지 올릴 수 있어요.`, HttpStatus.TOO_MANY_REQUESTS);
    }
    const key = `attach/${userId}/${randomUUID()}.${EXT[type]}`;
    await this.storage.put(key, clean, type);
    const row = await this.prisma.postAttachment.create({ data: { uploaderId: userId, key, type, size: clean.length, name: cleanName(originalName, type) } });
    return view(row);
  }

  /** 아직 글에 연결하지 않은 내 업로드 취소 */
  async discard(userId: string, id: string) {
    const a = await this.prisma.postAttachment.findUnique({ where: { id } });
    if (!a || a.deletedAt || a.uploaderId !== userId) throw NotFound('첨부');
    if (a.postId) throw new AppError('ATTACHED', '글에 붙은 첨부는 글 수정에서 뺄 수 있어요.');
    await this.prisma.postAttachment.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  /**
   * 글 작성·수정 시 첨부 확정 (같은 트랜잭션). ids 가 최종 목록:
   * 새로 넣는 것은 내가 올린 미연결 첨부만, 빠진 기존 첨부는 삭제 표시.
   */
  async attach(tx: Prisma.TransactionClient, userId: string, postId: string, ids: string[] | undefined) {
    if (ids === undefined) return;
    const want = [...new Set(ids)];
    if (want.length > ATTACH_RULES.maxFiles) throw new AppError('TOO_MANY_FILES', `첨부는 글 하나에 ${ATTACH_RULES.maxFiles}개까지예요.`);
    const current = await tx.postAttachment.findMany({ where: { postId, deletedAt: null }, select: { id: true } });
    const have = new Set(current.map((c) => c.id));
    const add = want.filter((id) => !have.has(id));
    if (add.length) {
      const ok = await tx.postAttachment.findMany({ where: { id: { in: add }, uploaderId: userId, postId: null, deletedAt: null }, select: { id: true } });
      if (ok.length !== add.length) throw new AppError('INVALID_ATTACHMENT', '첨부를 다시 올려 주세요.');
      await tx.postAttachment.updateMany({ where: { id: { in: add } }, data: { postId } });
    }
    const remove = [...have].filter((id) => !want.includes(id));
    if (remove.length) await tx.postAttachment.updateMany({ where: { id: { in: remove } }, data: { deletedAt: new Date() } });
  }

  /** 글들의 첨부 목록 (화면 표시용) */
  async forPosts(postIds: string[]) {
    const rows = postIds.length ? await this.prisma.postAttachment.findMany({ where: { postId: { in: postIds }, deletedAt: null }, orderBy: { createdAt: 'asc' } }) : [];
    const map = new Map<string, AttachmentView[]>();
    for (const r of rows) map.set(r.postId!, [...(map.get(r.postId!) ?? []), view(r)]);
    return map;
  }

  /** 글 삭제 시 첨부도 삭제 표시 */
  removeForPost(tx: Prisma.TransactionClient, postId: string) {
    return tx.postAttachment.updateMany({ where: { postId, deletedAt: null }, data: { deletedAt: new Date() } });
  }

  /**
   * 내려받기 권한: 로그인 회원 + 글이 정상 상태 + (공개 글 또는 해당 회차 참여자). 운영자는 숨김 글도 열람(신고 처리용).
   * 연결 전 첨부는 올린 사람만.
   */
  async download(userId: string, role: UserRole, id: string) {
    const a = await this.prisma.postAttachment.findUnique({ where: { id }, include: { post: { select: { status: true, isPublic: true, roomId: true } } } });
    if (!a || a.deletedAt) throw NotFound('첨부');
    const staff = role !== 'USER';
    if (!a.post) { if (a.uploaderId !== userId) throw NotFound('첨부'); }
    else {
      if (a.post.status === 'DELETED' || (a.post.status !== 'VISIBLE' && !staff)) throw NotFound('첨부');
      if (!a.post.isPublic && !staff) {
        const member = a.post.roomId && (await this.prisma.enrollment.findFirst({ where: { userId, offeringId: a.post.roomId, status: { not: 'CANCELLED' } } }));
        if (!member) throw NotFound('첨부');
      }
    }
    const file = await this.storage.get(a.key);
    if (!file) throw NotFound('첨부');
    return { body: file.body, type: a.type, name: a.name };
  }

  /** 스터디룸 자료 모아보기: 그 방 글(정상)에 붙은 첨부, 최신순 */
  async roomFiles(roomId: string, take = 100) {
    const rows = await this.prisma.postAttachment.findMany({
      where: { deletedAt: null, post: { roomId, status: 'VISIBLE' } }, orderBy: { createdAt: 'desc' }, take,
      include: { post: { select: { id: true, title: true, author: { select: { nickname: true } } } } },
    });
    return rows.map((r) => ({ ...view(r), createdAt: r.createdAt, postId: r.post!.id, postTitle: r.post!.title, author: r.post!.author.nickname }));
  }

  /** 정리 배치: 삭제 표시된 첨부 + 연결 안 된 지 24시간 지난 업로드 → 저장소 파일 삭제 후 행 삭제. 재실행 안전 */
  async purge(now = new Date()) {
    const orphanBefore = new Date(now.getTime() - ATTACH_RULES.orphanHours * 3600_000);
    const rows = await this.prisma.postAttachment.findMany({ where: { OR: [{ deletedAt: { not: null } }, { postId: null, createdAt: { lt: orphanBefore } }] }, take: 500 });
    let removed = 0;
    for (const r of rows) {
      try { await this.storage.delete(r.key); await this.prisma.postAttachment.delete({ where: { id: r.id } }); removed += 1; }
      catch (e) { this.logger.warn(`첨부 정리 실패 ${r.id}: ${String(e)}`); }
    }
    return { removed };
  }
}
