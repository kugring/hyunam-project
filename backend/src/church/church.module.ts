import { Module } from '@nestjs/common';

import {
  BulletinService,
  ChurchMediaService,
  CommunityPostService,
  NoticeService,
  ResourceFileService,
} from './content';
import { OrganizationMembershipService, TeamOrganizationService } from './teams';

@Module({
  providers: [
    OrganizationMembershipService,
    TeamOrganizationService,
    NoticeService,
    CommunityPostService,
    BulletinService,
    ResourceFileService,
    ChurchMediaService,
  ],
  exports: [
    OrganizationMembershipService,
    TeamOrganizationService,
    NoticeService,
    CommunityPostService,
    BulletinService,
    ResourceFileService,
    ChurchMediaService,
  ],
})
export class ChurchModule {}
