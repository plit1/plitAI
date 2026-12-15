import { Global, Module } from '@nestjs/common';
import { ChallengesController } from './challenges.controller';
import { ChallengesService } from './challenges.service';
import { OpenAlertService } from './open-alert.service';

@Global()
@Module({ providers: [ChallengesService, OpenAlertService], controllers: [ChallengesController], exports: [ChallengesService, OpenAlertService] })
export class ChallengesModule {}
