import { Module } from '@nestjs/common';

import { TeamOrganizationService } from './teams';

@Module({
  providers: [TeamOrganizationService],
  exports: [TeamOrganizationService],
})
export class ChurchModule {}
