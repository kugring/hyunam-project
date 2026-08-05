import { Module } from '@nestjs/common';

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

@Module({
  providers: WORSHIP_SERVICES,
  exports: WORSHIP_SERVICES,
})
export class WorshipModule {}
