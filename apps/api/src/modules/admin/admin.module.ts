import { Module } from '@nestjs/common';
import { PaymentsModule } from '../payments/payments.module';
import { AdminController } from './admin.controller';
import { OfferingScheduleService } from './offering-schedule.service';
@Module({ imports: [PaymentsModule], controllers: [AdminController], providers: [OfferingScheduleService] })
export class AdminModule {}
