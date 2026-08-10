export abstract class ChurchPositionError extends Error {
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class ChurchPositionInputError extends ChurchPositionError {
  readonly code = 'CHURCH_POSITION_INPUT_INVALID';
}

export class ChurchPositionForbiddenError extends ChurchPositionError {
  readonly code = 'CHURCH_POSITION_FORBIDDEN';
}

export class ChurchPositionNotFoundError extends ChurchPositionError {
  readonly code = 'CHURCH_POSITION_NOT_FOUND';
}

export class ChurchPositionConflictError extends ChurchPositionError {
  readonly code = 'CHURCH_POSITION_CONFLICT';
}
