import { Module } from '@nestjs/common';

import {
  ChoirLineupAssignmentService,
  ChoirLineupService,
  PraiseLineupAssignmentService,
  PraiseLineupService,
} from './lineups';
import { PracticeItemVersionService, PracticeRoomService } from './practice';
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
];

@Module({
  providers: WORSHIP_SERVICES,
  exports: WORSHIP_SERVICES,
})
export class WorshipModule {}
