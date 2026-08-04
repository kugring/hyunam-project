import { Module } from '@nestjs/common';

import { CommunityPostService, NoticeService } from './content';
import { OrganizationMembershipService, TeamOrganizationService } from './teams';

@Module({
  providers: [
    OrganizationMembershipService,
    TeamOrganizationService,
    NoticeService,
    CommunityPostService,
  ],
  exports: [
    OrganizationMembershipService,
    TeamOrganizationService,
    NoticeService,
    CommunityPostService,
  ],
})
export class ChurchModule {}
