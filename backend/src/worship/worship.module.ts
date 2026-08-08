import { Module } from '@nestjs/common';

import { ChurchModule } from '@/church';
import { IdentityModule } from '@/identity';

import { AvailabilityService } from './availability';
import { PraiseCommentService } from './comments';
import { LineupService, LineupSlotService } from './lineups';
import { PracticeRoomGuard, WorshipLeaderGuard, WorshipTeamAccessGuard } from './access';
import { PracticeRoomService } from './practice';
import { PraiseService } from './praises';
import { RenditionService, SongService } from './songs';
import { CueService, SetListService, TrackStepService } from './setlists';
import {
  SessionRoleService,
  WorshipTeamQueryService,
  WorshipTeamsController,
} from './teams';
import { WorshipDomainErrorRegistration } from './worship-domain-errors';

const WORSHIP_GUARDS = [WorshipTeamAccessGuard, WorshipLeaderGuard, PracticeRoomGuard];

const WORSHIP_SERVICES = [SessionRoleService, WorshipTeamQueryService, PraiseService, CueService, SetListService, TrackStepService, LineupService, LineupSlotService, AvailabilityService, PraiseCommentService, SongService, RenditionService, PracticeRoomService];

@Module({
  imports: [IdentityModule, ChurchModule],
  controllers: [WorshipTeamsController],
  providers: [...WORSHIP_SERVICES, ...WORSHIP_GUARDS, WorshipDomainErrorRegistration],
  exports: [...WORSHIP_SERVICES, ...WORSHIP_GUARDS],
})
export class WorshipModule {}
