export abstract class LineupError extends Error {
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class LineupInputError extends LineupError {
  readonly code = 'WORSHIP_INPUT_INVALID';
}

export class LineupForbiddenError extends LineupError {
  readonly code = 'WORSHIP_FORBIDDEN';
}

export class LineupNotFoundError extends LineupError {
  readonly code = 'WORSHIP_NOT_FOUND';
}

export class LineupConflictError extends LineupError {
  readonly code = 'WORSHIP_CONFLICT';
}
