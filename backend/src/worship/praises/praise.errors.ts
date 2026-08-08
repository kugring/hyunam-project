export abstract class PraiseError extends Error {
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class PraiseInputError extends PraiseError {
  readonly code = 'PRAISE_INPUT_INVALID';
}

export class PraiseForbiddenError extends PraiseError {
  readonly code = 'PRAISE_FORBIDDEN';
}

export class PraiseNotFoundError extends PraiseError {
  readonly code = 'PRAISE_NOT_FOUND';
}

export class PraiseConflictError extends PraiseError {
  readonly code = 'PRAISE_CONFLICT';
}
