export abstract class PraiseCommentError extends Error {
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class PraiseCommentInputError extends PraiseCommentError {
  readonly code = 'WORSHIP_INPUT_INVALID';
}

export class PraiseCommentForbiddenError extends PraiseCommentError {
  readonly code = 'WORSHIP_FORBIDDEN';
}

export class PraiseCommentNotFoundError extends PraiseCommentError {
  readonly code = 'WORSHIP_NOT_FOUND';
}
