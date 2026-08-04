export abstract class CafeAccountError extends Error {
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class CafeAccountInputError extends CafeAccountError {
  readonly code = 'CAFE_ACCOUNT_INPUT_INVALID';
}

export class CafeAccountNotFoundError extends CafeAccountError {
  readonly code = 'CAFE_ACCOUNT_NOT_FOUND';
}

export class CafeAccountConflictError extends CafeAccountError {
  readonly code = 'CAFE_ACCOUNT_CONFLICT';
}

export class CafeAccountOwnerUnavailableError extends CafeAccountError {
  readonly code = 'CAFE_ACCOUNT_OWNER_UNAVAILABLE';
}

export class CafeAccountPinCollisionError extends CafeAccountError {
  readonly code = 'CAFE_ACCOUNT_PIN_COLLISION';
}
