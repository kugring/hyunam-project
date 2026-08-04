import { Module } from '@nestjs/common';

import { PraiseSetlistItemService, PraiseSetlistService } from './setlists';

const WORSHIP_SERVICES = [PraiseSetlistService, PraiseSetlistItemService];

@Module({
  providers: WORSHIP_SERVICES,
  exports: WORSHIP_SERVICES,
})
export class WorshipModule {}
