import { Module } from '@nestjs/common';

import { OrganizationMembershipService, TeamOrganizationService } from './teams';

@Module({
  providers: [OrganizationMembershipService, TeamOrganizationService],
  exports: [OrganizationMembershipService, TeamOrganizationService],
})
export class ChurchModule {}
