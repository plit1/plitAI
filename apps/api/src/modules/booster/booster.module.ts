import { Module } from '@nestjs/common';
import { PolicyModule } from '../policy/policy.module';
import { StudyModule } from '../study/study.module';
import { BoosterController } from './booster.controller';
import { BoosterService } from './booster.service';
import { MySummaryService } from './my-summary.service';
@Module({ imports: [StudyModule, PolicyModule], providers: [BoosterService, MySummaryService], controllers: [BoosterController] })
export class BoosterModule {}
