import { Module } from '@nestjs/common';

import {
  BulletinService,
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
  ],
  exports: [
    OrganizationMembershipService,
    TeamOrganizationService,
    NoticeService,
    CommunityPostService,
    BulletinService,
    ResourceFileService,
  ],
})
export class ChurchModule {}
