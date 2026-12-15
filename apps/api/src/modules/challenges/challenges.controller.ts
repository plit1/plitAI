import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Plan } from '@prisma/client';
import { IsEnum, IsIn, IsOptional, IsString, Length } from 'class-validator';
import { AuthUser, CurrentUser, Public } from '../../common/auth.decorators';
import { ChallengesService } from './challenges.service';
import { OpenAlertService } from './open-alert.service';

class JoinDto {
  @ApiProperty({ enum: Plan }) @IsEnum(Plan) plan: Plan;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(4, 16) referralCode?: string;
}
class ListQuery {
  @ApiPropertyOptional() @IsOptional() @IsString() certId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() field?: string;
  @ApiPropertyOptional({ enum: ['open', 'closed', 'upcoming'] }) @IsOptional() @IsIn(['open', 'closed', 'upcoming']) status?: 'open' | 'closed' | 'upcoming';
}

@ApiTags('challenges')
@Controller()
export class ChallengesController {
  constructor(private readonly challenges: ChallengesService, private readonly alerts: OpenAlertService) {}

  @Public() @Get('challenges')
  list(@Query() q: ListQuery) { return this.challenges.list(q); }

  /** 오픈 예정 회차 (홈 '오픈 예정' 목록) — :id 경로보다 먼저 선언 */
  @Public() @Get('challenges/upcoming')
  upcoming() { return this.alerts.upcoming(); }

  @ApiBearerAuth() @Get('me/open-alerts')
  myAlerts(@CurrentUser() u: AuthUser) { return this.alerts.mine(u.id); }

  @ApiBearerAuth() @Put('challenges/:id/open-alert')
  subscribe(@CurrentUser() u: AuthUser, @Param('id') id: string) { return this.alerts.subscribe(u.id, id); }

  @ApiBearerAuth() @Delete('challenges/:id/open-alert')
  unsubscribe(@CurrentUser() u: AuthUser, @Param('id') id: string) { return this.alerts.unsubscribe(u.id, id); }

  @Public() @Get('challenges/:id')
  detail(@Param('id') id: string) { return this.challenges.detail(id); }

  @ApiBearerAuth() @Post('challenges/:id/join')
  join(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: JoinDto) {
    return this.challenges.join(u.id, id, dto.plan, dto.referralCode);
  }

  @ApiBearerAuth() @Get('me/enrollments')
  mine(@CurrentUser() u: AuthUser) { return this.challenges.myEnrollments(u.id); }
}
