export abstract class WorshipMemberInputError extends Error {
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class AvailabilityInputError extends WorshipMemberInputError {
  readonly code = 'WORSHIP_INPUT_INVALID';
}

export class AvailabilityForbiddenError extends WorshipMemberInputError {
  readonly code = 'WORSHIP_FORBIDDEN';
}

export class AvailabilityNotFoundError extends WorshipMemberInputError {
  readonly code = 'WORSHIP_NOT_FOUND';
}
