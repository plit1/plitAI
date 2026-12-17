import { Module } from '@nestjs/common';
import { AdSettlementController } from './ad-settlement.controller';
import { AdSettlementService } from './ad-settlement.service';
import { AdsController } from './ads.controller';
import { AdsService } from './ads.service';
@Module({ providers: [AdsService, AdSettlementService], controllers: [AdsController, AdSettlementController] })
export class AdsModule {}
