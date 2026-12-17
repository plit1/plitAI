import { Module } from '@nestjs/common';
import { StartupPartnersService } from './startup-partners.service';
import { StartupController } from './startup.controller';
import { StartupService } from './startup.service';
@Module({ providers: [StartupService, StartupPartnersService], controllers: [StartupController] })
export class StartupModule {}
