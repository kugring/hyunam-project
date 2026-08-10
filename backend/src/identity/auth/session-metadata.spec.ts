import { normalizeSessionMetadata } from './session-metadata';

describe('normalizeSessionMetadata', () => {
  it('user-agent와 IPv4를 정리해 보존한다', () => {
    expect(
      normalizeSessionMetadata({ userAgent: '  Mozilla/5.0  ', ipAddress: ' 127.0.0.1 ' }),
    ).toEqual({ userAgent: 'Mozilla/5.0', ipAddress: '127.0.0.1' });
  });

  it('IPv6를 보존한다', () => {
    expect(normalizeSessionMetadata({ ipAddress: '2001:db8::1' }).ipAddress).toBe('2001:db8::1');
  });

  it('user-agent는 Unicode 문자 기준 500자까지만 보존한다', () => {
    const metadata = normalizeSessionMetadata({ userAgent: '😀'.repeat(501) });

    expect(Array.from(metadata.userAgent ?? '')).toHaveLength(500);
    expect(metadata.userAgent?.endsWith('😀')).toBe(true);
  });

  it.each(['', 'unknown', '127.0.0.1, 10.0.0.1', '300.1.1.1'])(
    '유효하지 않은 IP %p는 저장하지 않는다',
    (ipAddress) => {
      expect(normalizeSessionMetadata({ ipAddress }).ipAddress).toBeNull();
    },
  );

  it('빈 metadata를 null로 정규화한다', () => {
    expect(normalizeSessionMetadata({ userAgent: ' ', ipAddress: null })).toEqual({
      userAgent: null,
      ipAddress: null,
    });
  });
});
