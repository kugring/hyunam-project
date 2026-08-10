import { RefreshTokenHasher } from './refresh-token-hasher';

describe('RefreshTokenHasher', () => {
  const hasher = new RefreshTokenHasher();

  it('token을 고정 길이 SHA-256 digest로 바꾼다', () => {
    const digest = hasher.digest('signed.refresh.token');

    expect(digest).toMatch(/^sha256:[a-f0-9]{64}$/);
    expect(digest).not.toContain('signed.refresh.token');
    expect(hasher.digest('signed.refresh.token')).toBe(digest);
  });

  it('일치하는 token만 constant-time 비교 경로에서 승인한다', () => {
    const digest = hasher.digest('correct-token');

    expect(hasher.matches('correct-token', digest)).toBe(true);
    expect(hasher.matches('wrong-token', digest)).toBe(false);
  });

  it.each(['', 'sha256:', 'md5:abc', `sha256:${'z'.repeat(64)}`])(
    '손상된 저장값 %p를 예외 없이 거부한다',
    (storedDigest) => {
      expect(hasher.matches('token', storedDigest)).toBe(false);
    },
  );

  it('빈 token은 digest하지 않는다', () => {
    expect(() => hasher.digest('')).toThrow('비어 있을 수 없습니다');
    expect(hasher.matches('', hasher.digest('token'))).toBe(false);
  });
});
