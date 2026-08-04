export abstract class TeamOrganizationError extends Error {
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class TeamOrganizationInputError extends TeamOrganizationError {
  readonly code = 'TEAM_ORGANIZATION_INPUT_INVALID';
}

export class TeamOrganizationForbiddenError extends TeamOrganizationError {
  readonly code = 'TEAM_ORGANIZATION_FORBIDDEN';
}

export class TeamOrganizationNotFoundError extends TeamOrganizationError {
  readonly code = 'TEAM_ORGANIZATION_NOT_FOUND';
}

export class TeamOrganizationConflictError extends TeamOrganizationError {
  readonly code = 'TEAM_ORGANIZATION_CONFLICT';
}

export class TeamOrganizationInvariantError extends TeamOrganizationError {
  readonly code = 'TEAM_ORGANIZATION_INVARIANT_VIOLATION';
}
