import { Body, Controller, Get, HttpCode, Param, Post, Query, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString, Length } from 'class-validator';
import type { Request, Response } from 'express';
import { AuthUser, CurrentUser, Roles } from '../../common/auth.decorators';
import { AppError } from '../../common/errors';
import { isPeriod } from './ad-settlement.rules';
import { AdSettlementService } from './ad-settlement.service';

class PeriodDto { @ApiProperty({ example: '2026-11' }) @IsString() period: string; }
class InvoiceReqDto { @ApiProperty({ example: '123-45-67891' }) @IsString() @Length(10, 12) bizNo: string; @ApiProperty() @IsString() @Length(2, 60) bizName: string; }
class InvoiceRecDto { @ApiProperty() @IsString() invoiceNo: string; @ApiProperty({ example: '2026-12-05' }) @IsString() issuedAt: string; }
class PaidDto { @ApiProperty({ example: '2026-12-10' }) @IsString() paidAt: string; }
class VoidDto { @ApiProperty() @IsString() @Length(2, 200) reason: string; }
class ListQ { @ApiPropertyOptional() @IsOptional() @IsString() period?: string; }

@ApiTags('admin')
@ApiBearerAuth()
@Controller('admin/ads/settlements')
export class AdSettlementController {
  constructor(private readonly svc: AdSettlementService) {}

  @Roles('OPERATOR') @Get() list(@Query() q: ListQ) { return this.svc.list(q.period || undefined); }
  @Roles('OPERATOR') @Get('export.csv')
  async csv(@Query() q: PeriodDto, @Res() res: Response) {
    if (!isPeriod(q.period)) throw new AppError('INVALID_PERIOD', '정산 월을 YYYY-MM 형식으로 입력해 주세요.');
    res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="plit-ad-settlement-${q.period}.csv"`, 'Cache-Control': 'no-store' });
    res.send(await this.svc.csv(q.period));
  }
  @Roles('SUPER_ADMIN') @HttpCode(200) @Post('generate') generate(@CurrentUser() u: AuthUser, @Body() dto: PeriodDto, @Req() r: Request) { return this.svc.generate(u.id, dto.period, r.ip); }
  @Roles('SUPER_ADMIN') @HttpCode(200) @Post(':id/confirm') confirm(@CurrentUser() u: AuthUser, @Param('id') id: string, @Req() r: Request) { return this.svc.confirm(u.id, id, r.ip); }
  @Roles('SUPER_ADMIN') @HttpCode(200) @Post(':id/invoice-request') invReq(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: InvoiceReqDto, @Req() r: Request) { return this.svc.requestInvoice(u.id, id, dto.bizNo, dto.bizName, r.ip); }
  @Roles('SUPER_ADMIN') @HttpCode(200) @Post(':id/invoice-record') invRec(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: InvoiceRecDto, @Req() r: Request) { return this.svc.recordInvoice(u.id, id, dto.invoiceNo, dto.issuedAt, r.ip); }
  @Roles('SUPER_ADMIN') @HttpCode(200) @Post(':id/paid') paid(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: PaidDto, @Req() r: Request) { return this.svc.markPaid(u.id, id, dto.paidAt, r.ip); }
  @Roles('SUPER_ADMIN') @HttpCode(200) @Post(':id/void') voidIt(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: VoidDto, @Req() r: Request) { return this.svc.void(u.id, id, dto.reason, r.ip); }
}
