import { Module } from '@nestjs/common';

import { IdentityModule } from '@/identity';

import { PraiseService } from './praises';
import { SessionRoleService } from './teams';
import { WorshipDomainErrorRegistration } from './worship-domain-errors';

const WORSHIP_SERVICES = [SessionRoleService, PraiseService];

@Module({
  imports: [IdentityModule],
  controllers: [],
  providers: [...WORSHIP_SERVICES, WorshipDomainErrorRegistration],
  exports: WORSHIP_SERVICES,
})
export class WorshipModule {}
