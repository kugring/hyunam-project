export abstract class SongError extends Error {
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class SongInputError extends SongError {
  readonly code = 'WORSHIP_INPUT_INVALID';
}

export class SongForbiddenError extends SongError {
  readonly code = 'WORSHIP_FORBIDDEN';
}

export class SongNotFoundError extends SongError {
  readonly code = 'WORSHIP_NOT_FOUND';
}

export class SongConflictError extends SongError {
  readonly code = 'WORSHIP_CONFLICT';
}
