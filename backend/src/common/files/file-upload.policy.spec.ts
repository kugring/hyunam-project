import { FileUploadPolicy, parseAllowedMimeTypes } from './file-upload.policy';
import {
  FileDeclaredSizeInvalidError,
  FileMimeTypeNotAllowedError,
  FileStorageConfigurationError,
  StorageSizeLimitExceededError,
} from './storage.errors';

describe('FileUploadPolicy', () => {
  it('설정 MIME을 소문자 exact allowlist로 정규화한다', () => {
    const result = parseAllowedMimeTypes(' image/JPEG,application/pdf,image/jpeg ');
    expect([...result]).toEqual(['image/jpeg', 'application/pdf']);
  });

  it.each(['', 'image', 'image/*', 'image/jpeg,invalid'])(
    '잘못된 MIME 설정 %p를 거부한다',
    (value) => {
      expect(() => parseAllowedMimeTypes(value)).toThrow(FileStorageConfigurationError);
    },
  );

  it('Content-Type parameter를 제거하고 allowlist MIME을 반환한다', () => {
    const policy = new FileUploadPolicy(100, new Set(['image/jpeg']));
    expect(policy.validate('Image/JPEG; charset=binary', 100)).toBe('image/jpeg');
  });

  it('allowlist 밖 MIME을 거부한다', () => {
    const policy = new FileUploadPolicy(100, new Set(['application/pdf']));
    expect(() => policy.validate('text/html')).toThrow(FileMimeTypeNotAllowedError);
  });

  it.each([-1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    '잘못된 선언 크기 %p를 거부한다',
    (size) => {
      const policy = new FileUploadPolicy(100, new Set(['application/pdf']));
      expect(() => policy.validate('application/pdf', size)).toThrow(
        FileDeclaredSizeInvalidError,
      );
    },
  );

  it('선언 크기가 설정 제한을 넘으면 stream 처리 전에 거부한다', () => {
    const policy = new FileUploadPolicy(100, new Set(['application/pdf']));
    expect(() => policy.validate('application/pdf', 101)).toThrow(
      StorageSizeLimitExceededError,
    );
  });
});
