import { Module } from '@nestjs/common';

import { ChurchModule } from '@/church';
import { IdentityModule } from '@/identity';

import { AvailabilityService } from './availability';
import { PraiseCommentService } from './comments';
import {
  LineupQueryService,
  LineupService,
  LineupSlotService,
  LineupsController,
} from './lineups';
import { PracticeRoomGuard, WorshipLeaderGuard, WorshipTeamAccessGuard } from './access';
import {
  PracticeAnnotationService,
  PracticeCommentService,
  PracticeAnnotationsController,
  PracticeChangesService,
  PracticeQueryService,
  PracticeRoomService,
  PracticeRoomsController,
} from './practice';
import { PraiseQueryService, PraiseService, PraisesController } from './praises';
import {
  RenditionService,
  SongQueryService,
  SongService,
  SongsController,
} from './songs';
import {
  CueService,
  SetListQueryService,
  SetListService,
  SetListsController,
  TrackStepService,
} from './setlists';
import {
  SessionRoleService,
  WorshipTeamQueryService,
  WorshipTeamsController,
} from './teams';
import { WorshipDomainErrorRegistration } from './worship-domain-errors';

const WORSHIP_GUARDS = [WorshipTeamAccessGuard, WorshipLeaderGuard, PracticeRoomGuard];

const WORSHIP_SERVICES = [SessionRoleService, WorshipTeamQueryService, PraiseService, PraiseQueryService, CueService, SetListService, SetListQueryService, TrackStepService, LineupService, LineupSlotService, LineupQueryService, AvailabilityService, PraiseCommentService, SongService, RenditionService, SongQueryService, PracticeRoomService, PracticeQueryService, PracticeChangesService, PracticeAnnotationService, PracticeCommentService];

@Module({
  imports: [IdentityModule, ChurchModule],
  controllers: [WorshipTeamsController, PraisesController, SetListsController, LineupsController, PracticeRoomsController, PracticeAnnotationsController, SongsController],
  providers: [...WORSHIP_SERVICES, ...WORSHIP_GUARDS, WorshipDomainErrorRegistration],
  exports: [...WORSHIP_SERVICES, ...WORSHIP_GUARDS],
})
export class WorshipModule {}
