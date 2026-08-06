import { Module } from '@nestjs/common';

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
  PracticeAnnotationService,
  PracticeItemVersionService,
  PracticeRenderService,
  PracticeRoomCloseService,
  PracticeRoomService,
  PracticeSetlistSyncService,
} from './practice';
import {
  ChoirSetlistPieceService,
  ChoirSetlistService,
  PraiseSetlistItemService,
  PraiseSetlistService,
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
];

const WORSHIP_GUARDS = [PraiseAccessGuard, ChoirAccessGuard, PracticeRoomGuard];

@Module({
  imports: [IdentityModule],
  providers: [...WORSHIP_SERVICES, ...WORSHIP_GUARDS],
  exports: [...WORSHIP_SERVICES, ...WORSHIP_GUARDS],
})
export class WorshipModule {}
