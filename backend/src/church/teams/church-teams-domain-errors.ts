import { HttpStatus, Injectable, type OnModuleInit } from '@nestjs/common';

import { DomainErrorRegistry } from '@/common/http';

import {
  OrganizationMembershipConflictError,
  OrganizationMembershipForbiddenError,
  OrganizationMembershipInputError,
  OrganizationMembershipInvariantError,
  OrganizationMembershipNotFoundError,
} from './organization-membership.errors';
import {
  TeamOrganizationConflictError,
  TeamOrganizationForbiddenError,
  TeamOrganizationInputError,
  TeamOrganizationInvariantError,
  TeamOrganizationNotFoundError,
} from './team-organization.errors';

@Injectable()
export class ChurchTeamsDomainErrorRegistration implements OnModuleInit {
  constructor(private readonly registry: DomainErrorRegistry) {}

  onModuleInit(): void {
    this.registry.register([
      { error: TeamOrganizationInputError, status: HttpStatus.BAD_REQUEST },
      { error: TeamOrganizationForbiddenError, status: HttpStatus.FORBIDDEN },
      { error: TeamOrganizationNotFoundError, status: HttpStatus.NOT_FOUND },
      { error: TeamOrganizationConflictError, status: HttpStatus.CONFLICT },
      { error: TeamOrganizationInvariantError, status: HttpStatus.CONFLICT },
      { error: OrganizationMembershipInputError, status: HttpStatus.BAD_REQUEST },
      { error: OrganizationMembershipForbiddenError, status: HttpStatus.FORBIDDEN },
      { error: OrganizationMembershipNotFoundError, status: HttpStatus.NOT_FOUND },
      { error: OrganizationMembershipConflictError, status: HttpStatus.CONFLICT },
      { error: OrganizationMembershipInvariantError, status: HttpStatus.CONFLICT },
    ]);
  }
}
