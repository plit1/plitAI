import { Body, Controller, Get, HttpCode, Param, Patch, Post, Put, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsOptional, IsString, Length, ValidateIf } from 'class-validator';
import type { Request } from 'express';
import { AuthUser, CurrentUser, Roles } from '../../common/auth.decorators';
import { CATEGORIES } from '../community/community.service';
import { StudyRoomService } from './study-room.service';

class ShareConsentDto { @ApiProperty() @IsBoolean() enabled: boolean; }
class SendDto { @ApiProperty() @IsString() @Length(1, 1000) body: string; }
class RoomPostDto {
  @ApiProperty({ enum: CATEGORIES }) @IsIn(CATEGORIES as unknown as string[]) category: string;
  @ApiProperty() @IsString() @Length(1, 100) title: string;
  @ApiProperty() @IsString() @Length(1, 3000) body: string;
  @ApiPropertyOptional({ description: '전체 커뮤니티 공개 고지 확인' }) @IsOptional() @IsBoolean() ack?: boolean;
  @ApiPropertyOptional({ type: [String], description: '첨부 ID (먼저 업로드)' }) @IsOptional() @IsArray() @ArrayMaxSize(10) @IsString({ each: true }) attachmentIds?: string[];
}
class AdminRoomDto {
  @ApiPropertyOptional({ nullable: true, description: 'ISO 일시, null 이면 종료 예약 취소' }) @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() closeAt?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() autoShare?: boolean;
}

@ApiTags('study-room')
@ApiBearerAuth()
@Controller()
export class StudyRoomController {
  constructor(private readonly svc: StudyRoomService) {}

  @Get('study-rooms/:id') summary(@CurrentUser() u: AuthUser, @Param('id') id: string) { return this.svc.summary(u.id, u.role, id); }
  @Get('study-rooms/:id/messages') messages(@CurrentUser() u: AuthUser, @Param('id') id: string, @Query('before') before?: string) { return this.svc.history(u.id, u.role, id, before); }
  /** WebSocket 이 안 될 때의 REST 전송 (같은 가드·방송) */
  @Post('study-rooms/:id/messages') send(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: SendDto) { return this.svc.send(u.id, u.role, id, dto.body); }
  @Get('study-rooms/:id/posts') posts(@CurrentUser() u: AuthUser, @Param('id') id: string, @Query('cursor') cursor?: string) { return this.svc.posts(u.id, u.role, id, cursor); }
  /** 자료 모아보기: 이 방 글에 붙은 첨부 */
  @Get('study-rooms/:id/files') files(@CurrentUser() u: AuthUser, @Param('id') id: string) { return this.svc.files(u.id, u.role, id); }
  @Post('study-rooms/:id/posts') post(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: RoomPostDto) { return this.svc.createPost(u.id, u.role, id, dto); }

  @Get('study-rooms/:id/share-consent') consent(@CurrentUser() u: AuthUser, @Param('id') id: string) { return this.svc.shareConsent(u.id, u.role, id); }
  @Put('study-rooms/:id/share-consent') setConsent(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: ShareConsentDto) { return this.svc.setShareConsent(u.id, u.role, id, dto.enabled); }

  @Roles('OPERATOR') @Patch('admin/study-rooms/:id') adminSet(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: AdminRoomDto, @Req() r: Request) { return this.svc.adminSet(u.id, id, dto, r.ip); }
  @Roles('SUPER_ADMIN') @HttpCode(200) @Post('admin/study-rooms/purge') purge() { return this.svc.purgeDue(); }
}
