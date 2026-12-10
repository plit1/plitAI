import { Body, Controller, HttpCode, Logger, Post } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common/auth.decorators';

/**
 * 브라우저 콘텐츠 보안 정책(CSP) 위반 보고 수신 — 보고 전용(Report-Only) 단계에서 실제 차단 전 위반을 관찰하기 위함.
 * 저장하지 않고 요약만 로그(CloudWatch)에 남긴다. 개인정보가 담길 수 있는 쿼리스트링은 잘라낸다.
 */
@ApiExcludeController()
@Controller('security')
export class CspReportController {
  private readonly logger = new Logger('CSP');
  @Public() @Throttle({ default: { limit: 30, ttl: 60_000 } }) @HttpCode(204)
  @Post('csp-report')
  report(@Body() body: unknown) {
    const reports = Array.isArray(body) ? body : [body];
    for (const raw of reports.slice(0, 10)) {
      const r = (raw as Record<string, Record<string, unknown>>)?.['csp-report'] ?? (raw as Record<string, Record<string, unknown>>)?.body ?? {};
      const strip = (v: unknown) => (typeof v === 'string' ? v.split('?')[0].slice(0, 200) : undefined);
      this.logger.warn({ msg: 'csp-violation', page: strip(r['document-uri'] ?? r.documentURL), directive: strip(r['effective-directive'] ?? r.effectiveDirective ?? r['violated-directive']), blocked: strip(r['blocked-uri'] ?? r.blockedURL) });
    }
  }
}
