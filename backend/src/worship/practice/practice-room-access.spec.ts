import { PermissionScopeType, PracticeRoomStatus } from '@prisma/client';

import { WorshipForbiddenError, WorshipNotFoundError } from '../shared';
import {
  loadPracticeRoomOwner,
  requireOpenPracticeRoom,
  requirePracticeRoomManageGrant,
} from './practice-room-access';
import { PracticeInvariantError } from './practice.errors';

const ACTOR_ID = 7n;
const ROOM_ID = 151n;
const TEAM_ID = 11n;
const PRAISE_ID = 21n;
const CHOIR_ID = 22n;

function storedRoom(overrides: Record<string, unknown> = {}) {
  return {
    id: ROOM_ID,
    team_id: TEAM_ID,
    status: PracticeRoomStatus.OPEN,
    praiseSetlist: { praise: { id: PRAISE_ID } },
    choirSetlist: null,
    ...overrides,
  };
}

function transactionHarness(room: unknown = storedRoom()) {
  return {
    user: { findFirst: jest.fn().mockResolvedValue({ id: ACTOR_ID }) },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue({ id: 91n }) },
    practiceRoom: { findFirst: jest.fn().mockResolvedValue(room) },
  };
}

describe('loadPracticeRoomOwner', () => {
  it('찬양팀 콘티 방은 PRAISE scope와 찬양팀 ID를 돌려준다', async () => {
    const transaction = transactionHarness();

    await expect(loadPracticeRoomOwner(transaction as never, ROOM_ID)).resolves.toEqual({
      roomId: ROOM_ID,
      teamId: TEAM_ID,
      status: PracticeRoomStatus.OPEN,
      scopeType: PermissionScopeType.PRAISE,
      organizationId: PRAISE_ID,
    });
  });

  it('성가대 콘티 방은 CHOIR scope와 성가대 ID를 돌려준다', async () => {
    const transaction = transactionHarness(
      storedRoom({ praiseSetlist: null, choirSetlist: { choir: { id: CHOIR_ID } } }),
    );

    await expect(loadPracticeRoomOwner(transaction as never, ROOM_ID)).resolves.toEqual(
      expect.objectContaining({
        scopeType: PermissionScopeType.CHOIR,
        organizationId: CHOIR_ID,
      }),
    );
  });

  it('활성 연습방이 없으면 거절한다', async () => {
    const transaction = transactionHarness(null);

    await expect(loadPracticeRoomOwner(transaction as never, ROOM_ID)).rejects.toThrow(
      WorshipNotFoundError,
    );
  });

  it('원본 콘티가 없거나 둘 다면 불변식 위반이다', async () => {
    const neither = transactionHarness(storedRoom({ praiseSetlist: null, choirSetlist: null }));
    await expect(loadPracticeRoomOwner(neither as never, ROOM_ID)).rejects.toThrow(
      PracticeInvariantError,
    );

    const both = transactionHarness(
      storedRoom({ choirSetlist: { choir: { id: CHOIR_ID } } }),
    );
    await expect(loadPracticeRoomOwner(both as never, ROOM_ID)).rejects.toThrow(
      PracticeInvariantError,
    );
  });
});

describe('requirePracticeRoomManageGrant', () => {
  it('방이 속한 조직 scope로 권한을 판정한다', async () => {
    const transaction = transactionHarness();

    await requirePracticeRoomManageGrant(transaction as never, ACTOR_ID, ROOM_ID);

    expect(transaction.userPermissionGrant.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            { scope_type: PermissionScopeType.GLOBAL, scope_id: null },
            { scope_type: PermissionScopeType.PRAISE, scope_id: PRAISE_ID },
          ],
        }),
      }),
    );
  });

  it('권한이 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.userPermissionGrant.findFirst.mockResolvedValue(null);

    await expect(
      requirePracticeRoomManageGrant(transaction as never, ACTOR_ID, ROOM_ID),
    ).rejects.toThrow(WorshipForbiddenError);
  });
});

describe('requireOpenPracticeRoom', () => {
  it('OPEN 방만 통과한다', () => {
    expect(() =>
      requireOpenPracticeRoom({
        roomId: ROOM_ID,
        teamId: TEAM_ID,
        status: PracticeRoomStatus.OPEN,
        scopeType: PermissionScopeType.PRAISE,
        organizationId: PRAISE_ID,
      }),
    ).not.toThrow();
  });

  it('CLOSED·ARCHIVED 방은 거절한다', () => {
    for (const status of [PracticeRoomStatus.CLOSED, PracticeRoomStatus.ARCHIVED]) {
      expect(() =>
        requireOpenPracticeRoom({
          roomId: ROOM_ID,
          teamId: TEAM_ID,
          status,
          scopeType: PermissionScopeType.PRAISE,
          organizationId: PRAISE_ID,
        }),
      ).toThrow(PracticeInvariantError);
    }
  });
});
