import {
  FileDeclaredSizeInvalidError,
  FileMimeTypeNotAllowedError,
  FileStorageConfigurationError,
  StorageSizeLimitExceededError,
} from './storage.errors';

const MIME_TYPE_PATTERN = /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/;

export const FILE_UPLOAD_POLICY = Symbol('FILE_UPLOAD_POLICY');

export function parseAllowedMimeTypes(value: string): ReadonlySet<string> {
  const mimeTypes = value
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.length > 0);
  if (mimeTypes.length === 0 || mimeTypes.some((item) => !MIME_TYPE_PATTERN.test(item))) {
    throw new FileStorageConfigurationError('FILE_ALLOWED_MIME_TYPES 설정이 올바르지 않습니다.');
  }
  return new Set(mimeTypes);
}

export class FileUploadPolicy {
  readonly maxBytes: number;
  private readonly allowedMimeTypes: ReadonlySet<string>;

  constructor(maxBytes: number, allowedMimeTypes: ReadonlySet<string>) {
    if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0) {
      throw new FileStorageConfigurationError('FILE_MAX_BYTES는 양의 안전한 정수여야 합니다.');
    }
    if (allowedMimeTypes.size === 0) {
      throw new FileStorageConfigurationError('허용 MIME type이 하나 이상 필요합니다.');
    }
    this.maxBytes = maxBytes;
    this.allowedMimeTypes = new Set(allowedMimeTypes);
  }

  validate(mimeType: string, declaredSizeBytes?: number): string {
    const normalizedMimeType = mimeType.split(';', 1)[0].trim().toLowerCase();
    if (!MIME_TYPE_PATTERN.test(normalizedMimeType) || !this.allowedMimeTypes.has(normalizedMimeType)) {
      throw new FileMimeTypeNotAllowedError(normalizedMimeType);
    }
    if (declaredSizeBytes !== undefined) {
      if (!Number.isSafeInteger(declaredSizeBytes) || declaredSizeBytes < 0) {
        throw new FileDeclaredSizeInvalidError();
      }
      if (declaredSizeBytes > this.maxBytes) {
        throw new StorageSizeLimitExceededError(this.maxBytes);
      }
    }
    return normalizedMimeType;
  }
}
