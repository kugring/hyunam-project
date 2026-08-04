export abstract class UserIdentityError extends Error {
  abstract readonly code: string;

  protected constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class UserDeletedError extends UserIdentityError {
  readonly code = 'USER_DELETED';

  constructor() {
    super('삭제된 사용자입니다. 관리자 복원 후 다시 로그인해 주세요.');
  }
}

export class OAuthAccountDeletedError extends UserIdentityError {
  readonly code = 'OAUTH_ACCOUNT_DELETED';

  constructor() {
    super('삭제된 OAuth 연결입니다. 관리자 복원이 필요합니다.');
  }
}

export class DefaultMemberPositionUnavailableError extends UserIdentityError {
  readonly code = 'DEFAULT_MEMBER_POSITION_UNAVAILABLE';

  constructor() {
    super('활성 MEMBER 레벨 10 기본 직책이 없습니다.');
  }
}

export class CurrentPositionUnavailableError extends UserIdentityError {
  readonly code = 'CURRENT_POSITION_UNAVAILABLE';

  constructor() {
    super('현재 사용자의 활성 직책을 확인할 수 없습니다.');
  }
}
