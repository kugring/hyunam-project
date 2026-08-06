import { Module } from '@nestjs/common';

import { ChurchModule } from '@/church';
import { IdentityModule } from '@/identity';

import {
  ChoirAccessGuard,
  PracticeRoomGuard,
  PraiseAccessGuard,
} from './access';
import {
  ChoirLineupAssignmentService,
  ChoirLineupAssignmentsController,
  ChoirLineupService,
  ChoirLineupsController,
  ChoirLineupsNestedController,
  PraiseLineupAssignmentService,
  PraiseLineupAssignmentsController,
  PraiseLineupService,
  PraiseLineupsController,
  PraiseLineupsNestedController,
  WorshipLineupQueryService,
} from './lineups';
import {
  ServiceOccurrenceQueryService,
  ServiceOccurrenceService,
  ServiceOccurrencesController,
  SongQueryService,
  SongService,
  SongsController,
} from './catalog';

import {
  ChoirsController,
  PraisesController,
  WorshipOrganizationQueryService,
} from './organizations';
import {
  PracticeAnnotationService,
  PracticeAnnotationsController,
  PracticeItemVersionService,
  PracticeItemVersionsController,
  PracticeQueryService,
  PracticeRenderService,
  PracticeRoomCloseService,
  PracticeRoomItemsController,
  PracticeRoomService,
  PracticeRoomsController,
  PracticeSetlistSyncService,
} from './practice';
import {
  ChoirSetlistPieceService,
  ChoirSetlistPiecesController,
  ChoirSetlistService,
  ChoirSetlistsController,
  ChoirSetlistsNestedController,
  PraiseSetlistItemService,
  PraiseSetlistItemsController,
  PraiseSetlistService,
  PraiseSetlistsController,
  PraiseSetlistsNestedController,
  WorshipDomainErrorRegistration,
  WorshipSetlistQueryService,
} from './setlists';

const WORSHIP_SERVICES = [
  PraiseSetlistService,
  PraiseSetlistItemService,
  PraiseLineupService,
  PraiseLineupAssignmentService,
  ChoirSetlistService,
  ChoirSetlistPieceService,
  ChoirLineupService,
  ChoirLineupAssignmentService,
  PracticeRoomService,
  PracticeItemVersionService,
  PracticeSetlistSyncService,
  PracticeAnnotationService,
  PracticeRenderService,
  PracticeRoomCloseService,
  PracticeQueryService,
  SongService,
  SongQueryService,
  ServiceOccurrenceService,
  ServiceOccurrenceQueryService,
  WorshipOrganizationQueryService,
  WorshipSetlistQueryService,
  WorshipLineupQueryService,
];


const WORSHIP_GUARDS = [PraiseAccessGuard, ChoirAccessGuard, PracticeRoomGuard];

@Module({
  imports: [IdentityModule, ChurchModule],
  controllers: [
    PraisesController,
    ChoirsController,
    PraiseSetlistsNestedController,
    PraiseSetlistsController,
    PraiseSetlistItemsController,
    ChoirSetlistsNestedController,
    ChoirSetlistsController,
    ChoirSetlistPiecesController,
    PraiseLineupsNestedController,
    PraiseLineupsController,
    PraiseLineupAssignmentsController,
    ChoirLineupsNestedController,
    ChoirLineupsController,
    ChoirLineupAssignmentsController,
    SongsController,
    ServiceOccurrencesController,
    PracticeRoomsController,
    PracticeRoomItemsController,
    PracticeItemVersionsController,
    PracticeAnnotationsController,
  ],

  providers: [
    ...WORSHIP_SERVICES,
    ...WORSHIP_GUARDS,
    WorshipDomainErrorRegistration,
  ],
  exports: [...WORSHIP_SERVICES, ...WORSHIP_GUARDS],
})
export class WorshipModule {}
