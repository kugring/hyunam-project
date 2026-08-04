export abstract class OrganizationMembershipError extends Error {
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class OrganizationMembershipInputError extends OrganizationMembershipError {
  readonly code = 'ORGANIZATION_MEMBERSHIP_INPUT_INVALID';
}

export class OrganizationMembershipForbiddenError extends OrganizationMembershipError {
  readonly code = 'ORGANIZATION_MEMBERSHIP_FORBIDDEN';
}

export class OrganizationMembershipNotFoundError extends OrganizationMembershipError {
  readonly code = 'ORGANIZATION_MEMBERSHIP_NOT_FOUND';
}

export class OrganizationMembershipConflictError extends OrganizationMembershipError {
  readonly code = 'ORGANIZATION_MEMBERSHIP_CONFLICT';
}

export class OrganizationMembershipInvariantError extends OrganizationMembershipError {
  readonly code = 'ORGANIZATION_MEMBERSHIP_INVARIANT_VIOLATION';
}
