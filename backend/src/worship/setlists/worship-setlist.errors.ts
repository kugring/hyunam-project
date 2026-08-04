export abstract class WorshipSetlistError extends Error {
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class WorshipSetlistInputError extends WorshipSetlistError {
  readonly code = 'WORSHIP_SETLIST_INPUT_INVALID';
}

export class WorshipSetlistForbiddenError extends WorshipSetlistError {
  readonly code = 'WORSHIP_SETLIST_FORBIDDEN';
}

export class WorshipSetlistNotFoundError extends WorshipSetlistError {
  readonly code = 'WORSHIP_SETLIST_NOT_FOUND';
}

export class WorshipSetlistConflictError extends WorshipSetlistError {
  readonly code = 'WORSHIP_SETLIST_CONFLICT';
}
