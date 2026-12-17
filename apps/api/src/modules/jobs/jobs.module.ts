import { Module } from '@nestjs/common';
import { JobAlertsService } from './job-alerts.service';
import { JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';
@Module({ providers: [JobsService, JobAlertsService], controllers: [JobsController] })
export class JobsModule {}
