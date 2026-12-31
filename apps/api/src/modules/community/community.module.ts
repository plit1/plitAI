import { Module } from '@nestjs/common';
import { CommunityController } from './community.controller';
import { AttachmentsService } from './attachments.service';
import { CommunityService } from './community.service';
import { ModerationService } from './moderation.service';
@Module({ providers: [CommunityService, ModerationService, AttachmentsService], controllers: [CommunityController], exports: [CommunityService, ModerationService, AttachmentsService] })
export class CommunityModule {}
