import type { AuthPrincipal } from '@/identity/auth';

import type { UserAccountLifecycleService } from './user-account-lifecycle.service';
import type { UserProfileService } from './user-profile.service';
import type { UserQueryService } from './user-query.service';
import { UsersController } from './users.controller';

describe('UsersController', () => {
  const principal = { userId: 11n, sessionId: 1n } as AuthPrincipal;

  function controller(overrides: {
    query?: Partial<UserQueryService>;
    profile?: Partial<UserProfileService>;
    lifecycle?: Partial<UserAccountLifecycleService>;
  } = {}) {
    return new UsersController(
      {
        listUsers: jest.fn().mockResolvedValue({ items: [], page_info: {} }),
        getUser: jest.fn().mockResolvedValue({ id: '41' }),
        listMemberships: jest.fn().mockResolvedValue({ items: [] }),
        ...overrides.query,
      } as UserQueryService,
      {
        patchUser: jest.fn().mockResolvedValue({ id: '41' }),
        ...overrides.profile,
      } as UserProfileService,
      {
        deleteUser: jest.fn().mockResolvedValue(undefined),
        restoreUser: jest.fn().mockResolvedValue(undefined),
        ...overrides.lifecycle,
      } as UserAccountLifecycleService,
    );
  }

  it('list는 actor와 쿼리를 조회 서비스에 넘긴다', async () => {
    const query = { listUsers: jest.fn().mockResolvedValue({ items: [] }) };
    await controller({ query }).list(principal, { q: '홍', limit: 10 });
    expect(query.listUsers).toHaveBeenCalledWith({
      actorUserId: 11n,
      q: '홍',
      cursor: undefined,
      limit: 10,
    });
  });

  it('getOne은 id를 bigint로 변환한다', async () => {
    const query = { getUser: jest.fn().mockResolvedValue({ id: '41' }) };
    await controller({ query }).getOne(principal, { id: '41' });
    expect(query.getUser).toHaveBeenCalledWith(11n, 41n);
  });

  it('patch는 body를 프로필 서비스에 넘긴다', async () => {
    const profile = { patchUser: jest.fn().mockResolvedValue({ id: '41' }) };
    await controller({ profile }).patch(principal, { id: '41' }, { name: '김' });
    expect(profile.patchUser).toHaveBeenCalledWith(11n, 41n, { name: '김' });
  });

  it('remove는 lifecycle delete를 호출한다', async () => {
    const lifecycle = { deleteUser: jest.fn().mockResolvedValue(undefined) };
    await expect(controller({ lifecycle }).remove(principal, { id: '41' })).resolves.toEqual({
      deleted: true,
    });
    expect(lifecycle.deleteUser).toHaveBeenCalledWith({
      actorUserId: 11n,
      targetUserId: 41n,
    });
  });

  it('restore는 lifecycle restore를 호출한다', async () => {
    const lifecycle = { restoreUser: jest.fn().mockResolvedValue(undefined) };
    await expect(controller({ lifecycle }).restore(principal, { id: '41' })).resolves.toEqual({
      restored: true,
    });
  });

  it('memberships는 id를 넘긴다', async () => {
    const query = { listMemberships: jest.fn().mockResolvedValue({ items: [] }) };
    await controller({ query }).memberships(principal, { id: '41' });
    expect(query.listMemberships).toHaveBeenCalledWith(11n, 41n);
  });
});
