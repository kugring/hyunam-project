import { PermissionScopeType, PracticeRoomStatus, PracticeVersionSource } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import { WorshipConflictError, WorshipInputError, WorshipNotFoundError } from '../shared';
import { PracticeItemVersionService } from './practice-item-version.service';
import { PracticeInvariantError } from './practice.errors';

const ACTOR_ID = 7n;
const ROOM_ID = 151n;
const ITEM_ID = 201n;
const CURRENT_VERSION_ID = 301n;
const NEW_VERSION_ID = 302n;
const FILE_ID = 51n;
const FINGERPRINT = 'f'.repeat(64);

function currentVersion(overrides: Record<string, unknown> = {}) {
  return {
    id: CURRENT_VERSION_ID,
    version_number: 1,
    source_fingerprint: FINGERPRINT,
    source_file_id: FILE_ID,
    title_snapshot: '주 은혜임을',
    artist_snapshot: '어노인팅',
    sort_order: 1,
    performance_key: 'G',
    tempo_note: '♩=72',
    repeat_note: null,
    item_note: null,
    ...overrides,
  };
}

function createdVersion(overrides: Record<string, unknown> = {}) {
  return {
    id: NEW_VERSION_ID,
    practice_room_item_id: ITEM_ID,
    previous_version_id: CURRENT_VERSION_ID,
    version_source: PracticeVersionSource.MANUAL_EDIT,
    version_number: 2,
    source_fingerprint: FINGERPRINT,
    source_file_id: FILE_ID,
    title_snapshot: '주 은혜임을',
    artist_snapshot: '어노인팅',
    sort_order: 1,
    performance_key: 'A',
    tempo_note: '♩=72',
    repeat_note: null,
    item_note: null,
    created_by_user_id: ACTOR_ID,
    ...overrides,
  };
}

function transactionHarness() {
  return {
    user: { findFirst: jest.fn().mockResolvedValue({ id: ACTOR_ID }) },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue({ id: 91n }) },
    fileObject: { findFirst: jest.fn().mockResolvedValue({ id: FILE_ID }) },
    practiceRoom: {
      findFirst: jest.fn().mockResolvedValue({
        id: ROOM_ID,
        team_id: 11n,
        status: PracticeRoomStatus.OPEN,
        praiseSetlist: { praise: { id: 21n } },
        choirSetlist: null,
      }),
    },
    practiceRoomItem: {
      findFirst: jest.fn().mockResolvedValue({
        id: ITEM_ID,
        practice_room_id: ROOM_ID,
        current_version_id: CURRENT_VERSION_ID,
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    practiceItemVersion: {
      findFirst: jest.fn().mockResolvedValue(currentVersion()),
      create: jest.fn().mockResolvedValue(createdVersion()),
    },
  };
}

function service(transaction: object): PracticeItemVersionService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new PracticeItemVersionService(prisma);
}

function uniqueViolationError() {
  return Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
}

function baseInput(overrides: Record<string, unknown> = {}) {
  return {
    actorUserId: ACTOR_ID,
    practiceRoomItemId: ITEM_ID,
    expectedCurrentVersionId: CURRENT_VERSION_ID,
    performanceKey: 'A',
    ...overrides,
  };
}

describe('PracticeItemVersionService.createManualEdit 버전 생성', () => {
  it('MANUAL_EDIT 버전을 만들고 번호를 하나 올린다', async () => {
    const transaction = transactionHarness();

    await service(transaction).createManualEdit(baseInput());

    expect(transaction.practiceItemVersion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          practice_room_item_id: ITEM_ID,
          previous_version_id: CURRENT_VERSION_ID,
          version_source: PracticeVersionSource.MANUAL_EDIT,
          version_number: 2,
          created_by_user_id: ACTOR_ID,
        }),
      }),
    );
  });

  it('fingerprint를 이전 버전에서 그대로 계승한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).createManualEdit(baseInput());

    expect(transaction.practiceItemVersion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ source_fingerprint: FINGERPRINT }),
      }),
    );
  });

  it('제목과 아티스트를 그대로 계승한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).createManualEdit(baseInput());

    expect(transaction.practiceItemVersion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          title_snapshot: '주 은혜임을',
          artist_snapshot: '어노인팅',
        }),
      }),
    );
  });

  it('주지 않은 필드는 이전 버전 값을 계승한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).createManualEdit(baseInput());

    expect(transaction.practiceItemVersion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          performance_key: 'A',
          tempo_note: '♩=72',
          sort_order: 1,
          source_file_id: FILE_ID,
        }),
      }),
    );
  });

  it('null로 지우는 것과 주지 않는 것을 구분한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).createManualEdit(
      baseInput({ performanceKey: null, sourceFileId: null }),
    );

    expect(transaction.practiceItemVersion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          performance_key: null,
          source_file_id: null,
          tempo_note: '♩=72',
        }),
      }),
    );
    // null로 지울 때는 파일을 조회하지 않는다.
    expect(transaction.fileObject.findFirst).not.toHaveBeenCalled();
  });

  it('악보를 바꿀 때 활성 FileObject를 요구한다', async () => {
    const transaction = transactionHarness();
    transaction.fileObject.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).createManualEdit(baseInput({ sourceFileId: 52n })),
    ).rejects.toThrow(WorshipInputError);
    expect(transaction.practiceItemVersion.create).not.toHaveBeenCalled();
  });

  it('바꿀 내용이 없으면 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).createManualEdit({
        actorUserId: ACTOR_ID,
        practiceRoomItemId: ITEM_ID,
        expectedCurrentVersionId: CURRENT_VERSION_ID,
      }),
    ).rejects.toThrow(WorshipInputError);
  });

  it('입력값을 검증한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).createManualEdit(
        baseInput({ sortOrder: 1.5, performanceKey: undefined }),
      ),
    ).rejects.toThrow(WorshipInputError);
    await expect(
      service(transaction).createManualEdit(baseInput({ performanceKey: '가'.repeat(21) })),
    ).rejects.toThrow(WorshipInputError);
  });
});

describe('PracticeItemVersionService.createManualEdit 버전 교체', () => {
  it('기대 버전일 때만 current_version_id를 옮긴다', async () => {
    const transaction = transactionHarness();

    await service(transaction).createManualEdit(baseInput());

    expect(transaction.practiceRoomItem.updateMany).toHaveBeenCalledWith({
      where: {
        id: ITEM_ID,
        current_version_id: CURRENT_VERSION_ID,
        deleted_at: null,
      },
      data: { current_version_id: NEW_VERSION_ID },
    });
  });

  it('그 사이 다른 수정이 반영됐으면 충돌로 처리한다', async () => {
    const transaction = transactionHarness();
    transaction.practiceRoomItem.updateMany.mockResolvedValue({ count: 0 });

    await expect(service(transaction).createManualEdit(baseInput())).rejects.toThrow(
      WorshipConflictError,
    );
  });

  it('기대 버전이 현재 버전이 아니면 만들지도 않는다', async () => {
    const transaction = transactionHarness();
    transaction.practiceItemVersion.findFirst.mockResolvedValue(null);

    await expect(service(transaction).createManualEdit(baseInput())).rejects.toThrow(
      WorshipConflictError,
    );
    expect(transaction.practiceItemVersion.create).not.toHaveBeenCalled();
  });

  it('기대 버전이 같은 곡 소유이면서 현재 버전인지 함께 확인한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).createManualEdit(baseInput());

    expect(transaction.practiceItemVersion.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: CURRENT_VERSION_ID,
          practice_room_item_id: ITEM_ID,
          deleted_at: null,
          currentForItems: { some: { id: ITEM_ID } },
        },
      }),
    );
  });
});

describe('PracticeItemVersionService.createManualEdit 접근 제어', () => {
  it('활성 곡이 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.practiceRoomItem.findFirst.mockResolvedValue(null);

    await expect(service(transaction).createManualEdit(baseInput())).rejects.toThrow(
      WorshipNotFoundError,
    );
  });

  it('OPEN이 아닌 방은 수정할 수 없다', async () => {
    const transaction = transactionHarness();
    transaction.practiceRoom.findFirst.mockResolvedValue({
      id: ROOM_ID,
      team_id: 11n,
      status: PracticeRoomStatus.CLOSED,
      praiseSetlist: { praise: { id: 21n } },
      choirSetlist: null,
    });

    await expect(service(transaction).createManualEdit(baseInput())).rejects.toThrow(
      PracticeInvariantError,
    );
    expect(transaction.practiceItemVersion.create).not.toHaveBeenCalled();
  });

  it('방이 속한 조직 scope로 권한을 판정한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).createManualEdit(baseInput());

    expect(transaction.userPermissionGrant.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            { scope_type: PermissionScopeType.GLOBAL, scope_id: null },
            { scope_type: PermissionScopeType.PRAISE, scope_id: 21n },
          ],
        }),
      }),
    );
  });
});

describe('PracticeItemVersionService.createManualEdit 버전 번호 유일', () => {
  it('같은 번호가 이미 있으면 충돌로 처리한다', async () => {
    const transaction = transactionHarness();
    transaction.practiceItemVersion.create.mockRejectedValue(uniqueViolationError());

    await expect(service(transaction).createManualEdit(baseInput())).rejects.toThrow(
      WorshipConflictError,
    );
  });

  it('유일 제약이 아닌 오류는 그대로 올린다', async () => {
    const transaction = transactionHarness();
    transaction.practiceItemVersion.create.mockRejectedValue(new Error('connection lost'));

    await expect(service(transaction).createManualEdit(baseInput())).rejects.toThrow(
      'connection lost',
    );
  });
});
