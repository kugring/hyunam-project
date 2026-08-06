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
  ChoirLineupService,
  PraiseLineupAssignmentService,
  PraiseLineupService,
} from './lineups';
import { ServiceOccurrenceService, SongService } from './catalog';
import {
  ChoirsController,
  PraisesController,
  WorshipOrganizationQueryService,
} from './organizations';
import {
  PracticeAnnotationService,
  PracticeItemVersionService,
  PracticeRenderService,
  PracticeRoomCloseService,
  PracticeRoomService,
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
  SongService,
  ServiceOccurrenceService,
  WorshipOrganizationQueryService,
  WorshipSetlistQueryService,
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
  ],
  providers: [
    ...WORSHIP_SERVICES,
    ...WORSHIP_GUARDS,
    WorshipDomainErrorRegistration,
  ],
  exports: [...WORSHIP_SERVICES, ...WORSHIP_GUARDS],
})
export class WorshipModule {}
