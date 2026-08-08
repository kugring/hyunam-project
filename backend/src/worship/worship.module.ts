import { Module } from '@nestjs/common';

import { IdentityModule } from '@/identity';

import { LineupService, LineupSlotService } from './lineups';
import { PraiseService } from './praises';
import { CueService, SetListService, TrackStepService } from './setlists';
import { SessionRoleService } from './teams';
import { WorshipDomainErrorRegistration } from './worship-domain-errors';

const WORSHIP_SERVICES = [SessionRoleService, PraiseService, CueService, SetListService, TrackStepService, LineupService, LineupSlotService];

@Module({
  imports: [IdentityModule],
  controllers: [],
  providers: [...WORSHIP_SERVICES, WorshipDomainErrorRegistration],
  exports: WORSHIP_SERVICES,
})
export class WorshipModule {}
