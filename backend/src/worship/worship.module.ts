import { Module } from '@nestjs/common';

import { PraiseLineupAssignmentService, PraiseLineupService } from './lineups';
import { PraiseSetlistItemService, PraiseSetlistService } from './setlists';

const WORSHIP_SERVICES = [
  PraiseSetlistService,
  PraiseSetlistItemService,
  PraiseLineupService,
  PraiseLineupAssignmentService,
];

@Module({
  providers: WORSHIP_SERVICES,
  exports: WORSHIP_SERVICES,
})
export class WorshipModule {}
