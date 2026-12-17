import { Module } from '@nestjs/common';
import { StudyRoomModule } from '../study-room/study-room.module';
import { StudyController } from './study.controller';
import { StudyService } from './study.service';
@Module({ imports: [StudyRoomModule], providers: [StudyService], controllers: [StudyController], exports: [StudyService] })
export class StudyModule {}
