import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query, Req, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { ReportStatus, ReportTarget } from '@prisma/client';
import { ArrayMaxSize, IsArray, IsEnum, IsIn, IsOptional, IsString, Length } from 'class-validator';
import type { Request, Response } from 'express';
import { AuthUser, CurrentUser, Public, Roles } from '../../common/auth.decorators';
import { AppError } from '../../common/errors';
import { PrismaService } from '../../common/prisma.service';
import { ATTACH_RULES } from './attachment.rules';
import { AttachmentsService } from './attachments.service';
import { CATEGORIES, CommunityService } from './community.service';
import { ModerationService } from './moderation.service';

class PostDto {
  @ApiProperty({ enum: CATEGORIES }) @IsIn(CATEGORIES as unknown as string[]) category: string;
  @ApiProperty() @IsString() @Length(1, 100) title: string;
  @ApiProperty() @IsString() @Length(1, 3000) body: string;
  @ApiPropertyOptional() @IsOptional() @IsString() certId?: string;
  @ApiPropertyOptional({ type: [String], description: '첨부 ID 최종 목록 (먼저 업로드)' }) @IsOptional() @IsArray() @ArrayMaxSize(10) @IsString({ each: true }) attachmentIds?: string[];
}
class EditDto {
  @ApiPropertyOptional({ enum: CATEGORIES }) @IsOptional() @IsIn(CATEGORIES as unknown as string[]) category?: string;
  @ApiProperty() @IsString() @Length(1, 100) title: string;
  @ApiProperty() @IsString() @Length(1, 3000) body: string;
  @ApiPropertyOptional({ type: [String], description: '첨부 ID 최종 목록 (먼저 업로드)' }) @IsOptional() @IsArray() @ArrayMaxSize(10) @IsString({ each: true }) attachmentIds?: string[];
}
class CommentDto { @ApiProperty() @IsString() @Length(1, 1000) body: string; }
class ReportDto {
  @ApiProperty({ enum: ReportTarget }) @IsEnum(ReportTarget) targetType: ReportTarget;
  @ApiProperty() @IsString() targetId: string;
  @ApiProperty() @IsString() @Length(2, 200) reason: string;
}
class ListQuery {
  @ApiPropertyOptional({ enum: CATEGORIES }) @IsOptional() @IsIn(CATEGORIES as unknown as string[]) category?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(1, 50) q?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() certId?: string;
  @ApiPropertyOptional({ enum: ['COMMUNITY', 'STUDY_ROOM'] }) @IsOptional() @IsIn(['COMMUNITY', 'STUDY_ROOM']) origin?: 'COMMUNITY' | 'STUDY_ROOM';
  @ApiPropertyOptional({ enum: ['recent', 'popular', 'comments'] }) @IsOptional() @IsIn(['recent', 'popular', 'comments']) sort?: 'recent' | 'popular' | 'comments';
  @ApiPropertyOptional() @IsOptional() @IsString() cursor?: string;
}
class ModerateDto { @ApiProperty({ enum: ['hide', 'restore', 'dismiss'] }) @IsIn(['hide', 'restore', 'dismiss']) action: 'hide' | 'restore' | 'dismiss'; }
class QueueQuery { @ApiPropertyOptional({ enum: ReportStatus }) @IsOptional() @IsEnum(ReportStatus) status?: ReportStatus; }

@ApiTags('community')
@Controller()
export class CommunityController {
  constructor(private readonly svc: CommunityService, private readonly mod: ModerationService, private readonly prisma: PrismaService, private readonly files: AttachmentsService) {}

  /** 비공개 스터디룸 글 접근: 해당 회차 참여자만 */
  private canSeeRoom = (userId?: string) => async (roomId: string) => !!userId && !!(await this.prisma.enrollment.findFirst({ where: { userId, offeringId: roomId, status: { not: 'CANCELLED' } } }));

  @Public() @Get('community/posts') list(@Query() q: ListQuery, @CurrentUser() u?: AuthUser) { return this.svc.list(u?.id, q); }
  @Public() @Get('community/posts/:id') detail(@Param('id') id: string, @CurrentUser() u?: AuthUser) { return this.svc.detail(id, u?.id, this.canSeeRoom(u?.id)); }

  @ApiBearerAuth() @Post('community/posts') create(@CurrentUser() u: AuthUser, @Body() dto: PostDto) { return this.svc.create(u.id, dto); }
  @ApiBearerAuth() @Patch('community/posts/:id') update(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: EditDto) { return this.svc.update(u.id, id, dto); }
  @ApiBearerAuth() @HttpCode(204) @Delete('community/posts/:id') remove(@CurrentUser() u: AuthUser, @Param('id') id: string) { return this.svc.remove(u.id, id); }
  @ApiBearerAuth() @Post('community/posts/:id/comments') comment(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: CommentDto) { return this.svc.comment(u.id, id, dto.body, this.canSeeRoom(u.id)); }
  @ApiBearerAuth() @HttpCode(204) @Delete('community/comments/:id') removeComment(@CurrentUser() u: AuthUser, @Param('id') id: string) { return this.svc.removeComment(u.id, id); }
  @ApiBearerAuth() @Put('community/posts/:id/like') like(@CurrentUser() u: AuthUser, @Param('id') id: string) { return this.svc.setLike(u.id, id, true); }
  @ApiBearerAuth() @Delete('community/posts/:id/like') unlike(@CurrentUser() u: AuthUser, @Param('id') id: string) { return this.svc.setLike(u.id, id, false); }

  /** 첨부 업로드 (글 작성 전). multer 는 UTF-8 파일 이름을 latin1 로 넘기므로 되돌린다 */
  @ApiBearerAuth() @Post('uploads/post-attachment') @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: ATTACH_RULES.maxBytes, files: 1 } }))
  upload(@CurrentUser() u: AuthUser, @UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new AppError('FILE_REQUIRED', '파일을 선택해주세요.');
    const utf8 = Buffer.from(file.originalname, 'latin1').toString('utf8');
    return this.files.upload(u.id, file.buffer, utf8.includes('\uFFFD') ? file.originalname : utf8);
  }
  @ApiBearerAuth() @HttpCode(204) @Delete('uploads/post-attachment/:id') discard(@CurrentUser() u: AuthUser, @Param('id') id: string) { return this.files.discard(u.id, id); }
  /** 첨부 내려받기: 사진은 화면에 표시, PDF 는 내려받기. 캐시는 본인 브라우저에만, MIME 스니핑·스크립트 실행 금지 */
  @ApiBearerAuth() @Get('community/attachments/:id')
  async download(@CurrentUser() u: AuthUser, @Param('id') id: string, @Res() res: Response) {
    const f = await this.files.download(u.id, u.role, id);
    const disp = f.type.startsWith('image/') ? 'inline' : 'attachment';
    res.set({ 'Content-Type': f.type, 'Content-Disposition': `${disp}; filename="file"; filename*=UTF-8''${encodeURIComponent(f.name)}`, 'Cache-Control': 'private, max-age=300', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; img-src 'self' data:; sandbox" });
    res.send(f.body);
  }

  @ApiBearerAuth() @Post('reports') report(@CurrentUser() u: AuthUser, @Body() dto: ReportDto) { return this.mod.report(u.id, dto.targetType, dto.targetId, dto.reason); }
  @ApiBearerAuth() @Get('me/blocks') blocks(@CurrentUser() u: AuthUser) { return this.mod.blocks(u.id); }
  @ApiBearerAuth() @HttpCode(204) @Put('me/blocks/:userId') block(@CurrentUser() u: AuthUser, @Param('userId') id: string) { return this.mod.block(u.id, id); }
  @ApiBearerAuth() @HttpCode(204) @Delete('me/blocks/:userId') unblock(@CurrentUser() u: AuthUser, @Param('userId') id: string) { return this.mod.unblock(u.id, id); }

  @Roles('OPERATOR') @Get('admin/reports') queue(@Query() q: QueueQuery) { return this.mod.queue(q.status); }
  @Roles('OPERATOR') @Post('admin/reports/:id/moderate') moderate(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: ModerateDto, @Req() r: Request) { return this.mod.moderate(u.id, id, dto.action, r.ip); }
}
