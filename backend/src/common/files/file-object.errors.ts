export abstract class FileObjectError extends Error {
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class FileObjectInputError extends FileObjectError {
  readonly code = 'FILE_OBJECT_INPUT_INVALID';
}

export class FileObjectForbiddenError extends FileObjectError {
  readonly code = 'FILE_OBJECT_FORBIDDEN';
}

export class FileObjectNotFoundError extends FileObjectError {
  readonly code = 'FILE_OBJECT_NOT_FOUND';
}

export class FileObjectConflictError extends FileObjectError {
  readonly code = 'FILE_OBJECT_CONFLICT';
}
