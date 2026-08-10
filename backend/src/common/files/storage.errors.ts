export abstract class FileStorageError extends Error {
  abstract readonly code: string;

  protected constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class StorageKeyInvalidError extends FileStorageError {
  readonly code = 'STORAGE_KEY_INVALID';

  constructor() {
    super('유효하지 않은 storage key입니다.');
  }
}

export class StoragePathEscapeError extends FileStorageError {
  readonly code = 'STORAGE_PATH_ESCAPE';

  constructor() {
    super('파일 경로가 storage root를 벗어났습니다.');
  }
}

export class StorageObjectNotFoundError extends FileStorageError {
  readonly code = 'STORAGE_OBJECT_NOT_FOUND';

  constructor() {
    super('저장된 파일을 찾을 수 없습니다.');
  }
}

export class StorageSizeLimitExceededError extends FileStorageError {
  readonly code = 'STORAGE_SIZE_LIMIT_EXCEEDED';

  constructor(readonly maxBytes: number) {
    super(`파일 크기가 ${maxBytes} byte 제한을 초과했습니다.`);
  }
}

export class StorageChecksumInvalidError extends FileStorageError {
  readonly code = 'STORAGE_CHECKSUM_INVALID';

  constructor() {
    super('checksum은 SHA-256 lowercase hex여야 합니다.');
  }
}

export class StorageChecksumMismatchError extends FileStorageError {
  readonly code = 'STORAGE_CHECKSUM_MISMATCH';

  constructor() {
    super('요청 checksum과 저장된 파일 checksum이 일치하지 않습니다.');
  }
}

export class FileMimeTypeNotAllowedError extends FileStorageError {
  readonly code = 'FILE_MIME_TYPE_NOT_ALLOWED';

  constructor(readonly mimeType: string) {
    super(`허용하지 않는 MIME type입니다: ${mimeType}`);
  }
}

export class FileDeclaredSizeInvalidError extends FileStorageError {
  readonly code = 'FILE_DECLARED_SIZE_INVALID';

  constructor() {
    super('선언 파일 크기는 0 이상의 안전한 정수여야 합니다.');
  }
}

export class FileStorageConfigurationError extends FileStorageError {
  readonly code = 'FILE_STORAGE_CONFIGURATION_INVALID';

  constructor(message: string) {
    super(message);
  }
}
