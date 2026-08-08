export abstract class PracticeError extends Error {
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class PracticeInputError extends PracticeError {
  readonly code = 'WORSHIP_INPUT_INVALID';
}

export class PracticeForbiddenError extends PracticeError {
  readonly code = 'WORSHIP_FORBIDDEN';
}

export class PracticeNotFoundError extends PracticeError {
  readonly code = 'WORSHIP_NOT_FOUND';
}

export class PracticeConflictError extends PracticeError {
  readonly code = 'WORSHIP_CONFLICT';
}
