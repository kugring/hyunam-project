import { PracticeRenderType, PracticeRoomStatus } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import { WorshipConflictError, WorshipForbiddenError, WorshipNotFoundError } from '../shared';
import {
  PRACTICE_RENDER_AGGREGATE,
  PRACTICE_RENDER_REQUESTED_EVENT,
  PracticeRenderService,
} from './practice-render.service';
import { PracticeInvariantError } from './practice.errors';

const MEMBER_ID = 9n;
const ROOM_ID = 151n;
const VERSION_ID = 301n;
const FILE_ID = 61n;
const PRAISE_ID = 21n;

function annotatableVersion(overrides: Record<string, unknown> = {}) {
  return {
    id: VERSION_ID,
    source_file_id: 51n,
    practiceRoomItem: {
      practice_room_id: ROOM_ID,
      current_version_id: VERSION_ID,
      deleted_at: null,
    },
    ...overrides,
  };
}

function transactionHarness(options: { isMember?: boolean; existingFinal?: boolean } = {}) {
  return {
    user: { findFirst: jest.fn().mockResolvedValue({ id: MEMBER_ID }) },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue(null) },
    praiseMember: {
      findFirst: jest.fn().mockResolvedValue((options.isMember ?? true) ? { id: 71n } : null),
    },
    choirMember: { findFirst: jest.fn().mockResolvedValue(null) },
    fileObject: { findFirst: jest.fn().mockResolvedValue({ id: FILE_ID }) },
    practiceRoom: {
      findFirst: jest.fn().mockResolvedValue({
        id: ROOM_ID,
        team_id: 11n,
        status: PracticeRoomStatus.OPEN,
        praiseSetlist: { praise: { id: PRAISE_ID } },
        choirSetlist: null,
      }),
    },
    practiceItemVersion: { findFirst: jest.fn().mockResolvedValue(annotatableVersion()) },
    practiceRender: {
      findFirst: jest
        .fn()
        .mockResolvedValue((options.existingFinal ?? false) ? { id: 401n } : null),
      create: jest.fn().mockResolvedValue({
        id: 402n,
        practice_item_version_id: VERSION_ID,
        file_id: FILE_ID,
        render_type: PracticeRenderType.FINAL,
        requested_by_user_id: null,
      }),
    },
    outboxEvent: { create: jest.fn().mockResolvedValue({ id: 501n }) },
  };
}

function service(transaction: object): PracticeRenderService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new PracticeRenderService(prisma);
}

describe('PracticeRenderService.requestIntermediate', () => {
  const base = { actorUserId: MEMBER_ID, practiceItemVersionId: VERSION_ID };

  it('Outbox에 합성 요청을 남기고 행은 만들지 않는다', async () => {
    const transaction = transactionHarness();

    await service(transaction).requestIntermediate(base);

    expect(transaction.outboxEvent.create).toHaveBeenCalledWith({
      data: {
        aggregate_type: PRACTICE_RENDER_AGGREGATE,
        aggregate_id: VERSION_ID,
        event_type: PRACTICE_RENDER_REQUESTED_EVENT,
        payload: {
          practiceItemVersionId: '301',
          renderType: PracticeRenderType.INTERMEDIATE,
          requestedByUserId: '9',
          occurredAt: expect.any(String),
        },
      },
    });
    // 파일이 아직 없으므로 PracticeRender 행은 만들지 않는다.
    expect(transaction.practiceRender.create).not.toHaveBeenCalled();
  });

  it('팀 구성원이면 관리 권한 없이 요청한다', async () => {
    const transaction = transactionHarness({ isMember: true });

    await expect(service(transaction).requestIntermediate(base)).resolves.toBeUndefined();
  });

  it('구성원도 관리자도 아니면 거절한다', async () => {
    const transaction = transactionHarness({ isMember: false });

    await expect(service(transaction).requestIntermediate(base)).rejects.toThrow(
      WorshipForbiddenError,
    );
    expect(transaction.outboxEvent.create).not.toHaveBeenCalled();
  });

  it('현재 버전이 아니면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.practiceItemVersion.findFirst.mockResolvedValue(
      annotatableVersion({
        practiceRoomItem: {
          practice_room_id: ROOM_ID,
          current_version_id: 302n,
          deleted_at: null,
        },
      }),
    );

    await expect(service(transaction).requestIntermediate(base)).rejects.toThrow(
      WorshipConflictError,
    );
  });

  it('악보가 없으면 합성할 수 없다', async () => {
    const transaction = transactionHarness();
    transaction.practiceItemVersion.findFirst.mockResolvedValue(
      annotatableVersion({ source_file_id: null }),
    );

    await expect(service(transaction).requestIntermediate(base)).rejects.toThrow(
      PracticeInvariantError,
    );
  });

  it('OPEN이 아닌 방에서는 요청할 수 없다', async () => {
    const transaction = transactionHarness();
    transaction.practiceRoom.findFirst.mockResolvedValue({
      id: ROOM_ID,
      team_id: 11n,
      status: PracticeRoomStatus.CLOSED,
      praiseSetlist: { praise: { id: PRAISE_ID } },
      choirSetlist: null,
    });

    await expect(service(transaction).requestIntermediate(base)).rejects.toThrow(
      PracticeInvariantError,
    );
  });
});

describe('PracticeRenderService.register', () => {
  const base = {
    practiceItemVersionId: VERSION_ID,
    fileId: FILE_ID,
    renderType: PracticeRenderType.FINAL,
  };

  it('결과 파일로 합성 행을 만든다', async () => {
    const transaction = transactionHarness();

    await expect(service(transaction).register(base)).resolves.toEqual({
      id: 402n,
      practiceItemVersionId: VERSION_ID,
      fileId: FILE_ID,
      renderType: PracticeRenderType.FINAL,
      requestedByUserId: null,
    });
  });

  it('현재 버전이나 OPEN 방을 요구하지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.practiceRoom.findFirst.mockResolvedValue({
      id: ROOM_ID,
      team_id: 11n,
      status: PracticeRoomStatus.CLOSED,
      praiseSetlist: { praise: { id: PRAISE_ID } },
      choirSetlist: null,
    });
    transaction.practiceItemVersion.findFirst.mockResolvedValue({ id: VERSION_ID });

    // 방을 닫은 뒤 worker가 FINAL을 올리는 것이 정상 흐름이다.
    await expect(service(transaction).register(base)).resolves.toBeDefined();
    expect(transaction.practiceRoom.findFirst).not.toHaveBeenCalled();
  });

  it('활성 FINAL이 이미 있으면 거절한다', async () => {
    const transaction = transactionHarness({ existingFinal: true });
    transaction.practiceItemVersion.findFirst.mockResolvedValue({ id: VERSION_ID });

    await expect(service(transaction).register(base)).rejects.toThrow(WorshipConflictError);
    expect(transaction.practiceRender.create).not.toHaveBeenCalled();
  });

  it('INTERMEDIATE는 여러 건을 허용한다', async () => {
    const transaction = transactionHarness({ existingFinal: true });
    transaction.practiceItemVersion.findFirst.mockResolvedValue({ id: VERSION_ID });

    await expect(
      service(transaction).register({ ...base, renderType: PracticeRenderType.INTERMEDIATE }),
    ).resolves.toBeDefined();
    // INTERMEDIATE는 기존 합성을 조회하지 않는다.
    expect(transaction.practiceRender.findFirst).not.toHaveBeenCalled();
  });

  it('활성 버전이 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.practiceItemVersion.findFirst.mockResolvedValue(null);

    await expect(service(transaction).register(base)).rejects.toThrow(WorshipNotFoundError);
  });

  it('삭제된 결과 파일은 등록할 수 없다', async () => {
    const transaction = transactionHarness();
    transaction.practiceItemVersion.findFirst.mockResolvedValue({ id: VERSION_ID });
    transaction.fileObject.findFirst.mockResolvedValue(null);

    await expect(service(transaction).register(base)).rejects.toThrow();
    expect(transaction.practiceRender.create).not.toHaveBeenCalled();
  });

  it('알 수 없는 renderType을 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).register({ ...base, renderType: 'PREVIEW' as PracticeRenderType }),
    ).rejects.toThrow(PracticeInvariantError);
  });
});
