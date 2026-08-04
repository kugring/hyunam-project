import { createOAuthState, isOAuthState, matchesOAuthState } from './oauth-state';

describe('OAuth state', () => {
  it('CSPRNG 32 byte base64url state를 생성한다', () => {
    const states = new Set(Array.from({ length: 20 }, () => createOAuthState()));

    expect(states.size).toBe(20);
    for (const state of states) {
      expect(state).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(Buffer.from(state, 'base64url')).toHaveLength(32);
    }
  });

  it('같은 형식과 값만 constant-time 비교 경로에서 승인한다', () => {
    const state = createOAuthState();

    expect(isOAuthState(state)).toBe(true);
    expect(matchesOAuthState(state, state)).toBe(true);
    expect(matchesOAuthState(state, createOAuthState())).toBe(false);
  });

  it.each(['', 'short', 'a'.repeat(42), 'a'.repeat(44), `${'a'.repeat(42)}+`])(
    '잘못된 state %p를 거부한다',
    (state) => {
      expect(isOAuthState(state)).toBe(false);
      expect(matchesOAuthState(createOAuthState(), state)).toBe(false);
    },
  );
});
