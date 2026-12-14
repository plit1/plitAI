import { Body, Controller, Get, Header, HttpCode, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsInt, IsNumber, Max, Min } from 'class-validator';
import { AuthUser, CurrentUser } from '../../common/auth.decorators';
import { limit } from '../../common/throttle';
import { BoosterService } from './booster.service';
import { MySummaryService } from './my-summary.service';

class AnalyzeDto {
  @ApiProperty() @IsNumber() @Min(0) @Max(80) hours: number;
  @ApiProperty() @IsNumber() @Min(0) @Max(100) progress: number;
  @ApiProperty({ type: [Number] }) @IsArray() @ArrayMinSize(5) @ArrayMaxSize(5) @IsInt({ each: true }) @Min(0, { each: true }) @Max(3, { each: true }) answers: number[];
}

/** AI 부스터 분석 (로그인 필요 · 외부 AI 미사용) + MY 요약 */
@ApiTags('ai-booster') @ApiBearerAuth()
@Controller()
export class BoosterController {
  constructor(private readonly svc: BoosterService, private readonly my: MySummaryService) {}

  @Get('ai/options') options(@CurrentUser() u: AuthUser) { return this.svc.options(u.id); }

  @Header('Cache-Control', 'no-store')
  @Get('ai/sessions/:offeringId') view(@CurrentUser() u: AuthUser, @Param('offeringId') id: string) { return this.svc.view(u.id, id); }

  @Throttle({ default: { limit: limit(20), ttl: 60_000 } }) @HttpCode(200)
  @Post('ai/sessions/:offeringId/analyze') analyze(@CurrentUser() u: AuthUser, @Param('offeringId') id: string, @Body() dto: AnalyzeDto) { return this.svc.analyze(u.id, id, dto); }

  @Throttle({ default: { limit: limit(20), ttl: 60_000 } }) @HttpCode(200)
  @Post('ai/sessions/:offeringId/missions/:missionId') mission(@CurrentUser() u: AuthUser, @Param('offeringId') id: string, @Param('missionId') m: string) { return this.svc.mission(u.id, id, m); }

  @Header('Cache-Control', 'no-store')
  @Get('me/summary') summary(@CurrentUser() u: AuthUser) { return this.my.summary(u.id); }
}
