export abstract class SetListError extends Error {
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class SetListInputError extends SetListError {
  readonly code = 'WORSHIP_INPUT_INVALID';
}

export class SetListForbiddenError extends SetListError {
  readonly code = 'WORSHIP_FORBIDDEN';
}

export class SetListNotFoundError extends SetListError {
  readonly code = 'WORSHIP_NOT_FOUND';
}

/**
 * 낙관적 재배열·동시 편집 충돌. 화면은 조용히 덮어쓰지 않고
 * 스냅샷 롤백 → 최신 재로드 → 사용자 알림으로 처리한다.
 */
export class SetListConflictError extends SetListError {
  readonly code = 'WORSHIP_CONFLICT';
}
