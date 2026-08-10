export abstract class PermissionGrantLifecycleError extends Error {
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class PermissionGrantInputError extends PermissionGrantLifecycleError {
  readonly code = 'PERMISSION_GRANT_INPUT_INVALID';
}

export class PermissionGrantForbiddenError extends PermissionGrantLifecycleError {
  readonly code = 'PERMISSION_GRANT_FORBIDDEN';
}

export class PermissionGrantScopeUnavailableError extends PermissionGrantLifecycleError {
  readonly code = 'PERMISSION_GRANT_SCOPE_UNAVAILABLE';
}

export class PermissionGrantConflictError extends PermissionGrantLifecycleError {
  readonly code = 'PERMISSION_GRANT_CONFLICT';
}

export class PermissionGrantNotFoundError extends PermissionGrantLifecycleError {
  readonly code = 'PERMISSION_GRANT_NOT_FOUND';
}
