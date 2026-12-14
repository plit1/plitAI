import { Body, Controller, Delete, Get, Header, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { ExamYn } from '@prisma/client';
import { IsBoolean, IsEnum, IsOptional, IsString, Length } from 'class-validator';
import { AuthUser, CurrentUser } from '../../common/auth.decorators';
import { ExamInfoService } from './exam-info.service';

class SaveDto {
  @ApiProperty() @IsString() @Length(1, 40) examNo: string;
  @ApiPropertyOptional({ enum: ExamYn }) @IsOptional() @IsEnum(ExamYn) applied?: ExamYn;
  @ApiPropertyOptional({ enum: ExamYn }) @IsOptional() @IsEnum(ExamYn) ticket?: ExamYn;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() consent?: boolean;
}

@ApiTags('exam-info')
@ApiBearerAuth()
@Controller()
export class ExamInfoController {
  constructor(private readonly svc: ExamInfoService) {}
  @Get('enrollments/:id/exam-info') @Header('Cache-Control', 'no-store') view(@CurrentUser() u: AuthUser, @Param('id') id: string) { return this.svc.view(u.id, id); }
  @Put('enrollments/:id/exam-info/:stage') @Header('Cache-Control', 'no-store') save(@CurrentUser() u: AuthUser, @Param('id') id: string, @Param('stage') stage: string, @Body() dto: SaveDto) { return this.svc.save(u.id, id, stage, dto); }
  @HttpCode(200) @Post('enrollments/:id/exam-info/:stage/reveal') @Header('Cache-Control', 'no-store') reveal(@CurrentUser() u: AuthUser, @Param('id') id: string, @Param('stage') stage: string) { return this.svc.reveal(u.id, id, stage); }
  @Delete('enrollments/:id/exam-info/:stage') remove(@CurrentUser() u: AuthUser, @Param('id') id: string, @Param('stage') stage: string) { return this.svc.remove(u.id, id, stage); }
  @Get('me/exam-info/summary') summary(@CurrentUser() u: AuthUser) { return this.svc.summary(u.id); }
}
