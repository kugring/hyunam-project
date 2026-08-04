export abstract class ChurchContentError extends Error {
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class ChurchContentInputError extends ChurchContentError {
  readonly code = 'CHURCH_CONTENT_INPUT_INVALID';
}

export class ChurchContentForbiddenError extends ChurchContentError {
  readonly code = 'CHURCH_CONTENT_FORBIDDEN';
}

export class ChurchContentNotFoundError extends ChurchContentError {
  readonly code = 'CHURCH_CONTENT_NOT_FOUND';
}

export class ChurchContentConflictError extends ChurchContentError {
  readonly code = 'CHURCH_CONTENT_CONFLICT';
}
