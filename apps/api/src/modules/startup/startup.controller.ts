import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query, Req } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsOptional, IsString, Length, ValidateIf } from 'class-validator';
import type { Request } from 'express';
import { AuthUser, CurrentUser, Public, Roles } from '../../common/auth.decorators';
import { StartupPartnersService } from './startup-partners.service';
import { STARTUP_PROVIDERS, StartupService } from './startup.service';

class Q {
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(1, 50) q?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() region?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() industry?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() stage?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() type?: string;
  @ApiPropertyOptional({ enum: ['match', 'deadline'] }) @IsOptional() @IsIn(['match', 'deadline']) sort?: 'match' | 'deadline';
  @ApiPropertyOptional() @IsOptional() @Transform(({ value }) => value === true || value === 'true') @IsBoolean() includeClosed?: boolean;
}
class ProfileDto {
  @ApiPropertyOptional({ nullable: true, description: 'null = 자격증 기반 추천 업종 사용' }) @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() industry: string | null;
  @ApiProperty() @IsString() @Length(0, 10) sido: string;
  @ApiProperty() @IsString() @Length(0, 20) sigungu: string;
  @ApiProperty() @IsString() stage: string;
  @ApiProperty() @IsString() @Length(0, 30) budget: string;
}
class TaskDto { @ApiProperty() @IsBoolean() done: boolean; }
class ProgramDto {
  @ApiProperty() @IsString() @Length(2, 100) title: string;
  @ApiProperty() @IsString() @Length(2, 60) agency: string;
  @ApiProperty({ example: '전국' }) @IsString() region: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(0, 20) sigungu?: string;
  @ApiProperty() @IsArray() @ArrayMaxSize(3) @IsString({ each: true }) targetStages: string[];
  @ApiProperty() @IsArray() @ArrayMaxSize(10) @IsString({ each: true }) industries: string[];
  @ApiProperty() @IsString() supportType: string;
  @ApiPropertyOptional() @IsOptional() @IsString() applyStart?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() applyEnd?: string;
  @ApiProperty() @IsString() @Length(2, 1000) eligibility: string;
  @ApiProperty() @IsString() @Length(2, 3000) summary: string;
  @ApiProperty() @IsString() sourceUrl: string;
}
class InquiryDto {
  @ApiProperty() @IsString() @Length(1, 40) service: string;
  @ApiProperty() @IsString() @Length(2, 40) region: string;
  @ApiProperty() @IsString() timing: string;
  @ApiProperty() @IsString() contact: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(0, 300) memo?: string;
  @ApiProperty({ description: '업체 개인정보 제공 동의 (true 여야 접수)' }) @IsBoolean() consent: boolean;
}
class InquiryStatusDto {
  @ApiProperty({ enum: ['REVIEW', 'CONTACTED', 'DONE', 'CANCELED'] }) @IsIn(['REVIEW', 'CONTACTED', 'DONE', 'CANCELED']) status: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(0, 200) note?: string;
}
class NoticeDto {
  @ApiProperty() @IsString() sido: string;
  @ApiProperty() @IsString() @Length(2, 100) title: string;
  @ApiProperty({ enum: ['GUARANTEE', 'LOAN', 'GRANT'] }) @IsString() type: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(0, 500) url?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(0, 300) note?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(0, 40) rate?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(0, 40) limit?: string;
  @ApiPropertyOptional({ description: '출처·기준일 — 금리·한도 입력 시 필수' }) @IsOptional() @IsString() @Length(0, 100) basis?: string;
}
class StatusDto { @ApiProperty({ enum: ['ACTIVE', 'HIDDEN'] }) @IsIn(['ACTIVE', 'HIDDEN']) status: 'ACTIVE' | 'HIDDEN'; }
class MapDto {
  @ApiPropertyOptional({ nullable: true }) @IsOptional() @ValidateIf((_, v) => v !== null) @IsString() industry: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(0, 100) reason?: string;
}

@ApiTags('startup')
@Controller()
export class StartupController {
  constructor(private readonly svc: StartupService, private readonly partners: StartupPartnersService, private readonly config: ConfigService) {}

  @Public() @Get('startup/meta') meta() { return this.svc.meta(); }
  @Public() @Get('startup/cert/:certId') certIndustry(@Param('certId') certId: string) { return this.svc.certIndustry(certId); }
  @Public() @Get('startup/programs') list(@Query() q: Q, @CurrentUser() u?: AuthUser) { return this.svc.programs(u?.id, q); }
  @Public() @Get('startup/programs/:id') one(@Param('id') id: string, @CurrentUser() u?: AuthUser) { return this.svc.program(id, u?.id); }
  @ApiBearerAuth() @Put('startup/programs/:id/save') save(@CurrentUser() u: AuthUser, @Param('id') id: string) { return this.svc.setSaved(u.id, id, true); }
  @ApiBearerAuth() @Delete('startup/programs/:id/save') unsave(@CurrentUser() u: AuthUser, @Param('id') id: string) { return this.svc.setSaved(u.id, id, false); }
  @ApiBearerAuth() @Get('me/startup/saved') saved(@CurrentUser() u: AuthUser) { return this.svc.saved(u.id); }
  @ApiBearerAuth() @Get('me/startup-profile') profile(@CurrentUser() u: AuthUser) { return this.svc.profile(u.id); }
  @ApiBearerAuth() @Put('me/startup-profile') saveProfile(@CurrentUser() u: AuthUser, @Body() dto: ProfileDto) { return this.svc.saveProfile(u.id, { ...dto, industry: dto.industry ?? null }); }
  @ApiBearerAuth() @Put('me/startup-profile/roadmap/:taskId') task(@CurrentUser() u: AuthUser, @Param('taskId') t: string, @Body() dto: TaskDto) { return this.svc.setTask(u.id, t, dto.done); }

  @Public() @Get('startup/fund-notices') notices(@Query('sido') sido?: string) { return this.partners.notices(sido || undefined); }
  @ApiBearerAuth() @Post('startup/partners/:id/inquiries') inquire(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: InquiryDto) { return this.partners.submit(u.id, id, dto); }
  @ApiBearerAuth() @Get('me/startup-inquiries') myInquiries(@CurrentUser() u: AuthUser) { return this.partners.mine(u.id); }
  @ApiBearerAuth() @HttpCode(200) @Post('me/startup-inquiries/:id/cancel') cancelInquiry(@CurrentUser() u: AuthUser, @Param('id') id: string) { return this.partners.cancel(u.id, id); }

  @Roles('OPERATOR') @Get('admin/startup/inquiries') adminInquiries(@Query('status') status?: string) { return this.partners.adminList(status || undefined); }
  @Roles('OPERATOR') @Patch('admin/startup/inquiries/:id') inquiryStatus(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: InquiryStatusDto, @Req() r: Request) { return this.partners.adminSetStatus(u.id, id, dto.status, dto.note, r.ip); }
  @Roles('OPERATOR') @Get('admin/startup/fund-notices') adminNotices() { return this.partners.adminNotices(); }
  @Roles('OPERATOR') @Post('admin/startup/fund-notices') createNotice(@CurrentUser() u: AuthUser, @Body() dto: NoticeDto, @Req() r: Request) { return this.partners.adminCreateNotice(u.id, dto, r.ip); }
  @Roles('OPERATOR') @Patch('admin/startup/fund-notices/:id') noticeStatus(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: StatusDto, @Req() r: Request) { return this.partners.adminSetNoticeStatus(u.id, id, dto.status, r.ip); }
  @Roles('OPERATOR') @Get('admin/startup/programs') adminList() { return this.svc.adminList(); }
  @Roles('OPERATOR') @Get('admin/startup/providers') providers() { return STARTUP_PROVIDERS({ KSTARTUP_SERVICE_KEY: this.config.get('KSTARTUP_SERVICE_KEY') }); }
  @Roles('OPERATOR') @Post('admin/startup/programs') create(@CurrentUser() u: AuthUser, @Body() dto: ProgramDto, @Req() r: Request) { return this.svc.adminCreate(u.id, dto, r.ip); }
  @Roles('OPERATOR') @Patch('admin/startup/programs/:id') status(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: StatusDto, @Req() r: Request) { return this.svc.adminSetStatus(u.id, id, dto.status, r.ip); }
  @Roles('OPERATOR') @Get('admin/startup/industry-map') map() { return this.svc.adminMap(); }
  @Roles('OPERATOR') @Put('admin/startup/industry-map/:certId') setMap(@CurrentUser() u: AuthUser, @Param('certId') id: string, @Body() dto: MapDto, @Req() r: Request) {
    return this.svc.adminSetMap(u.id, id, dto.industry ? { industry: dto.industry, reason: dto.reason?.trim() || '관리자 지정' } : null, r.ip);
  }
}
