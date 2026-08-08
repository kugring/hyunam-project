export abstract class SessionRoleError extends Error {
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class SessionRoleInputError extends SessionRoleError {
  readonly code = 'SESSION_ROLE_INPUT_INVALID';
}

export class SessionRoleForbiddenError extends SessionRoleError {
  readonly code = 'SESSION_ROLE_FORBIDDEN';
}

export class SessionRoleNotFoundError extends SessionRoleError {
  readonly code = 'SESSION_ROLE_NOT_FOUND';
}

export class SessionRoleConflictError extends SessionRoleError {
  readonly code = 'SESSION_ROLE_CONFLICT';
}
