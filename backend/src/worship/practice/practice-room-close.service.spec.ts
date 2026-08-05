import { PracticeRenderType, PracticeRoomStatus } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import { WorshipConflictError, WorshipForbiddenError } from '../shared';
import { PRACTICE_RENDER_REQUESTED_EVENT } from './practice-render.service';
import { PracticeRoomCloseService } from './practice-room-close.service';
import { PracticeInvariantError } from './practice.errors';

const ACTOR_ID = 7n;
const ROOM_ID = 151n;
const PRAISE_ID = 21n;
const NOW = new Date('2026-08-05T09:10:11.012Z');

function roomItem(versionId: bigint, sourceFileId: bigint | null = 51n) {
  return { currentVersion: { id: versionId, source_file_id: sourceFileId } };
}

function transactionHarness(items: unknown[] = [roomItem(301n)], hasGrant = true) {
  return {
    user: { findFirst: jest.fn().mockResolvedValue({ id: ACTOR_ID }) },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue(hasGrant ? { id: 91n } : null) },
    practiceRoom: {
      findFirst: jest.fn().mockResolvedValue({
        id: ROOM_ID,
        team_id: 11n,
        status: PracticeRoomStatus.OPEN,
        praiseSetlist: { praise: { id: PRAISE_ID } },
        choirSetlist: null,
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    practiceRoomItem: { findMany: jest.fn().mockResolvedValue(items) },
    outboxEvent: { create: jest.fn().mockResolvedValue({ id: 501n }) },
  };
}

function service(transaction: object): PracticeRoomCloseService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new PracticeRoomCloseService(prisma);
}

describe('PracticeRoomCloseService.close', () => {
  const base = { actorUserId: ACTOR_ID, practiceRoomId: ROOM_ID };

  it('OPEN일 때만 닫도록 CAS로 상태를 바꾼다', async () => {
    const transaction = transactionHarness();

    const result = await service(transaction).close(base, NOW);

    expect(result.closedAt).toEqual(NOW);
    expect(transaction.practiceRoom.updateMany).toHaveBeenCalledWith({
      where: { id: ROOM_ID, status: PracticeRoomStatus.OPEN, deleted_at: null },
      data: { status: PracticeRoomStatus.CLOSED, closed_at: NOW },
    });
  });

  it('활성 곡마다 FINAL 요청을 같은 트랜잭션에 남긴다', async () => {
    const transaction = transactionHarness([roomItem(301n), roomItem(302n)]);

    const result = await service(transaction).close(base, NOW);

    expect(result.requestedFinalCount).toBe(2);
    expect(transaction.outboxEvent.create).toHaveBeenCalledTimes(2);
    expect(transaction.outboxEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        aggregate_id: 301n,
        event_type: PRACTICE_RENDER_REQUESTED_EVENT,
        payload: expect.objectContaining({
          renderType: PracticeRenderType.FINAL,
          // 자동 생성이라 요청자가 없다.
          requestedByUserId: null,
        }),
      }),
    });
  });

  it('악보가 없는 곡은 건너뛰고 방은 닫는다', async () => {
    const transaction = transactionHarness([roomItem(301n), roomItem(302n, null)]);

    const result = await service(transaction).close(base, NOW);

    expect(result).toEqual(
      expect.objectContaining({ requestedFinalCount: 1, skippedWithoutScoreCount: 1 }),
    );
    expect(transaction.outboxEvent.create).toHaveBeenCalledTimes(1);
  });

  it('활성 곡이 없어도 방은 닫힌다', async () => {
    const transaction = transactionHarness([]);

    await expect(service(transaction).close(base, NOW)).resolves.toEqual(
      expect.objectContaining({ requestedFinalCount: 0, skippedWithoutScoreCount: 0 }),
    );
    expect(transaction.practiceRoom.updateMany).toHaveBeenCalled();
  });

  it('보관된 곡은 대상에서 뺀다', async () => {
    const transaction = transactionHarness();

    await service(transaction).close(base, NOW);

    expect(transaction.practiceRoomItem.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { practice_room_id: ROOM_ID, deleted_at: null },
      }),
    );
  });

  it('ORG_MANAGE 권한이 없으면 닫지 못한다', async () => {
    const transaction = transactionHarness([roomItem(301n)], false);

    await expect(service(transaction).close(base, NOW)).rejects.toThrow(WorshipForbiddenError);
    expect(transaction.practiceRoom.updateMany).not.toHaveBeenCalled();
  });

  it('이미 종료된 방은 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.practiceRoom.findFirst.mockResolvedValue({
      id: ROOM_ID,
      team_id: 11n,
      status: PracticeRoomStatus.CLOSED,
      praiseSetlist: { praise: { id: PRAISE_ID } },
      choirSetlist: null,
    });

    await expect(service(transaction).close(base, NOW)).rejects.toThrow(PracticeInvariantError);
  });

  it('동시에 닫으면 CAS가 0건이 되어 충돌로 처리한다', async () => {
    const transaction = transactionHarness();
    transaction.practiceRoom.updateMany.mockResolvedValue({ count: 0 });

    await expect(service(transaction).close(base, NOW)).rejects.toThrow(WorshipConflictError);
    // 상태를 못 바꿨으면 FINAL 요청도 남기지 않는다.
    expect(transaction.outboxEvent.create).not.toHaveBeenCalled();
  });
});
