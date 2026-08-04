export abstract class UserAccountLifecycleError extends Error {
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class UserAccountLifecycleInputError extends UserAccountLifecycleError {
  readonly code = 'USER_ACCOUNT_LIFECYCLE_INPUT_INVALID';
}

export class UserAccountLifecycleForbiddenError extends UserAccountLifecycleError {
  readonly code = 'USER_ACCOUNT_LIFECYCLE_FORBIDDEN';
}

export class UserAccountLifecycleNotFoundError extends UserAccountLifecycleError {
  readonly code = 'USER_ACCOUNT_LIFECYCLE_NOT_FOUND';
}

export class UserAccountLifecycleConflictError extends UserAccountLifecycleError {
  readonly code = 'USER_ACCOUNT_LIFECYCLE_CONFLICT';
}
