import { Module } from '@nestjs/common';
import { ExamInfoController } from './exam-info.controller';
import { ExamInfoService } from './exam-info.service';
@Module({ providers: [ExamInfoService], controllers: [ExamInfoController] })
export class ExamInfoModule {}
