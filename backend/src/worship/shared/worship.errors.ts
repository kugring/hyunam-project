export abstract class WorshipError extends Error {
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class WorshipInputError extends WorshipError {
  readonly code = 'WORSHIP_INPUT_INVALID';
}

export class WorshipForbiddenError extends WorshipError {
  readonly code = 'WORSHIP_FORBIDDEN';
}

export class WorshipNotFoundError extends WorshipError {
  readonly code = 'WORSHIP_NOT_FOUND';
}

export class WorshipConflictError extends WorshipError {
  readonly code = 'WORSHIP_CONFLICT';
}
