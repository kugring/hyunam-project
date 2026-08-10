import { Module } from '@nestjs/common';

import { ChurchModule } from '@/church';
import { RealtimeModule } from '@/common/realtime';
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
  PracticeGateway,
  PracticeVersionService,
  PracticeAnnotationsController,
  PracticeChangesService,
  PracticeQueryService,
  PracticeRoomService,
  PracticeRoomsController,
} from './practice';
import {
  MyAssignmentQueryService,
  PraiseQueryService,
  PraiseService,
  PraisesController,
} from './praises';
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

const WORSHIP_SERVICES = [SessionRoleService, WorshipTeamQueryService, PraiseService, PraiseQueryService, MyAssignmentQueryService, CueService, SetListService, SetListQueryService, TrackStepService, LineupService, LineupSlotService, LineupQueryService, AvailabilityService, PraiseCommentService, SongService, RenditionService, SongQueryService, PracticeRoomService, PracticeQueryService, PracticeChangesService, PracticeAnnotationService, PracticeCommentService, PracticeVersionService];

@Module({
  imports: [IdentityModule, ChurchModule, RealtimeModule],
  controllers: [WorshipTeamsController, PraisesController, SetListsController, LineupsController, PracticeRoomsController, PracticeAnnotationsController, SongsController],
  providers: [...WORSHIP_SERVICES, ...WORSHIP_GUARDS, PracticeGateway, WorshipDomainErrorRegistration],
  exports: [...WORSHIP_SERVICES, ...WORSHIP_GUARDS],
})
export class WorshipModule {}
