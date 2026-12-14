import { Body, Controller, Delete, Get, Header, HttpCode, Param, Post, Put, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsObject, IsOptional, IsString, Length, Max, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import type { Request } from 'express';
import { AuthUser, CurrentUser, Public, Roles } from '../../common/auth.decorators';
import { limit } from '../../common/throttle';
import { EVENT_TYPES, FinderService } from './finder.service';

/** 설문 입력 — 모든 항목 선택. 값의 허용 범위는 서비스에서 다시 거른다 */
class InputDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(0, 4) mbti?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(0, 10) social?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(0, 10) variety?: string;
  @ApiPropertyOptional({ description: '{ 관심사: 1~3 }' }) @IsOptional() @IsObject() interests?: Record<string, number>;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(0, 10) region?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(0, 20) edu?: string;
  @ApiPropertyOptional() @IsOptional() @IsArray() @ArrayMaxSize(12) @IsString({ each: true }) majors?: string[];
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(0, 10) status?: string;
  @ApiPropertyOptional() @IsOptional() @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) held?: string[];
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(0, 10) goal?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(0, 4) hours?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(0, 4) period?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(0, 30) exp?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(0, 10) eligOk?: string;
}
class SaveDto { @ApiProperty() @IsObject() @ValidateNested() @Type(() => InputDto) input: InputDto; }
class EventDto {
  @ApiProperty({ enum: EVENT_TYPES }) @IsIn(EVENT_TYPES as unknown as string[]) type: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(1, 40) runId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(1, 60) certId?: string;
}
class QDto { @ApiProperty() @IsString() @Length(1, 50) q: string; }
class WeightsDto {
  @ApiProperty() @IsInt() @Min(0) @Max(100) interest: number;
  @ApiProperty() @IsInt() @Min(0) @Max(100) goal: number;
  @ApiProperty() @IsInt() @Min(0) @Max(100) major: number;
  @ApiProperty() @IsInt() @Min(0) @Max(100) env: number;
  @ApiProperty() @IsInt() @Min(0) @Max(100) region: number;
}
class CertTagDto {
  @ApiProperty({ example: 'it:1, office:.4' }) @IsString() @Length(0, 300) interests: string;
  @ApiProperty({ example: '정보보안, 개발자' }) @IsString() @Length(0, 300) jobs: string;
}

@ApiTags('finder')
@Controller()
export class FinderController {
  constructor(private readonly svc: FinderService) {}

  @Public() @Get('finder/options') options() { return this.svc.options(); }
  @Public() @Get('finder/dream') dream(@Query() q: QDto) { return this.svc.dream(q.q); }
  @Public() @Get('finder/search') search(@Query() q: QDto) { return this.svc.search(q.q); }

  /** 로그인 없이 사용 가능. 입력은 계산에만 쓰고, 로그에는 개인 입력을 남기지 않는다 */
  @Public() @Throttle({ default: { limit: limit(30), ttl: 60_000 } }) @HttpCode(200) @Header('Cache-Control', 'no-store')
  @Post('finder/recommend') recommend(@Body() dto: InputDto) { return this.svc.recommend(dto); }

  @Public() @Throttle({ default: { limit: limit(60), ttl: 60_000 } }) @HttpCode(200)
  @Post('finder/events') event(@Body() dto: EventDto) { return this.svc.event(dto.type, dto.runId, dto.certId); }

  @ApiBearerAuth() @Header('Cache-Control', 'no-store') @Get('me/finder/saved') saved(@CurrentUser() u: AuthUser) { return this.svc.saved(u.id); }
  @ApiBearerAuth() @Post('me/finder/saved') save(@CurrentUser() u: AuthUser, @Body() dto: SaveDto) { return this.svc.save(u.id, dto.input); }
  @ApiBearerAuth() @Delete('me/finder/saved') removeAll(@CurrentUser() u: AuthUser) { return this.svc.removeSaved(u.id); }
  @ApiBearerAuth() @Delete('me/finder/saved/:id') remove(@CurrentUser() u: AuthUser, @Param('id') id: string) { return this.svc.removeSaved(u.id, id); }

  @Roles('OPERATOR') @Get('admin/finder') admin() { return this.svc.admin(); }
  @Roles('OPERATOR') @Put('admin/finder/weights') weights(@CurrentUser() u: AuthUser, @Body() dto: WeightsDto, @Req() r: Request) { return this.svc.setWeights(u.id, { ...dto }, r.ip); }
  @Roles('OPERATOR') @Put('admin/finder/certs/:certId') setCert(@CurrentUser() u: AuthUser, @Param('certId') id: string, @Body() dto: CertTagDto, @Req() r: Request) { return this.svc.setCert(u.id, id, dto, r.ip); }
  @Roles('OPERATOR') @Delete('admin/finder/certs/:certId') resetCert(@CurrentUser() u: AuthUser, @Param('certId') id: string, @Req() r: Request) { return this.svc.setCert(u.id, id, null, r.ip); }
}
