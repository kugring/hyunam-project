import type { PrismaService } from '@/common/database';
import type { RealtimeEmitter } from '@/common/realtime';
import type { PermissionGrantService } from '@/identity/auth';

import { PracticeVersionService } from './practice-version.service';
import {
  PracticeConflictError,
  PracticeForbiddenError,
  PracticeNotFoundError,
} from './practice.errors';

const PREVIOUS = {
  id: 321n,
  version_number: 1,
  source_fingerprint: 'fp-abc',
  source_file_id: 201n,
  title_snapshot: '주 은혜임을',
  artist_snapshot: '마커스워십',
  sort_order: 1,
  performance_key: 'D',
  tempo_note: null,
  repeat_note: null,
  item_note: null,
};

function harness(
  options: { leader?: boolean; currentVersionId?: bigint | null; swapped?: number } = {},
) {
  const client = {
    practiceRoomItem: {
      findFirst: jest.fn().mockResolvedValue({
        current_version_id:
          options.currentVersionId === undefined ? 321n : options.currentVersionId,
        practiceRoom: { id: 301n, setList: { worship_team_id: 31n } },
      }),
      updateMany: jest.fn().mockResolvedValue({ count: options.swapped ?? 1 }),
    },
    practiceItemVersion: {
      findFirst: jest.fn().mockResolvedValue(PREVIOUS),
      create: jest.fn().mockResolvedValue({ id: 322n }),
    },
  };

  const prisma = {
    ...client,
    worshipTeamMember: {
      findFirst: jest.fn().mockResolvedValue(options.leader === false ? null : { id: 1n }),
    },
    $transaction: jest.fn().mockImplementation((fn: (tx: unknown) => unknown) => fn(client)),
  } as unknown as PrismaService;

  const grants = {
    hasOrganizationManagementGrant: jest.fn().mockResolvedValue(false),
  } as unknown as PermissionGrantService;

  // 발행은 커밋 뒤에 일어난다. 여기서는 호출 여부만 본다.
  const realtimeEmitter = { emitToRooms: jest.fn() } as unknown as RealtimeEmitter;

  return {
    client,
    realtimeEmitter,
    service: new PracticeVersionService(prisma, grants, realtimeEmitter),
  };
}

describe('PracticeVersionService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('고치는 게 아니라 새 버전을 붙이고 포인터를 옮긴다', async () => {
    const { client, service } = harness();

    const result = await service.createManualEdit({
      actorUserId: 41n,
      practiceRoomItemId: 311n,
      expectedCurrentVersionId: 321n,
      performanceKey: 'A',
    });

    expect(result).toEqual({ practiceItemVersionId: 322n });
    expect(client.practiceItemVersion.create.mock.calls[0][0].data).toMatchObject({
      previous_version_id: 321n,
      version_source: 'MANUAL_EDIT',
      version_number: 2,
      performance_key: 'A',
    });
    expect(client.practiceRoomItem.updateMany).toHaveBeenCalledWith({
      where: { id: 311n, current_version_id: 321n },
      data: { current_version_id: 322n },
    });
  });

  it('fingerprint를 계승한다 — 방 안 수정이 원본 변경으로 잡히면 안 된다', async () => {
    const { client, service } = harness();

    await service.createManualEdit({
      actorUserId: 41n,
      practiceRoomItemId: 311n,
      expectedCurrentVersionId: 321n,
      itemNote: '2절부터 셋잇단',
    });

    expect(client.practiceItemVersion.create.mock.calls[0][0].data.source_fingerprint).toBe(
      'fp-abc',
    );
  });

  it('안 준 필드는 이전 버전 값을 그대로 물려받는다', async () => {
    const { client, service } = harness();

    await service.createManualEdit({
      actorUserId: 41n,
      practiceRoomItemId: 311n,
      expectedCurrentVersionId: 321n,
      itemNote: '메모만 바꿈',
    });

    const data = client.practiceItemVersion.create.mock.calls[0][0].data;
    // 메모만 보냈으니 키와 악보는 그대로여야 한다.
    expect(data.performance_key).toBe('D');
    expect(data.source_file_id).toBe(201n);
    expect(data.item_note).toBe('메모만 바꿈');
  });

  it('악보를 null로 지정하면 떼어낸다 — 안 보낸 것과 다르다', async () => {
    const { client, service } = harness();

    await service.createManualEdit({
      actorUserId: 41n,
      practiceRoomItemId: 311n,
      expectedCurrentVersionId: 321n,
      sourceFileId: null,
    });

    expect(client.practiceItemVersion.create.mock.calls[0][0].data.source_file_id).toBeNull();
  });

  it('그 사이 다른 사람이 고쳤으면 409다', async () => {
    const { service } = harness({ currentVersionId: 999n });

    await expect(
      service.createManualEdit({
        actorUserId: 41n,
        practiceRoomItemId: 311n,
        expectedCurrentVersionId: 321n,
      }),
    ).rejects.toBeInstanceOf(PracticeConflictError);
  });

  it('포인터 교체가 0행이면 경합이라 409다', async () => {
    const { service } = harness({ swapped: 0 });

    await expect(
      service.createManualEdit({
        actorUserId: 41n,
        practiceRoomItemId: 311n,
        expectedCurrentVersionId: 321n,
      }),
    ).rejects.toBeInstanceOf(PracticeConflictError);
  });

  it('인도자가 아니면 못 고친다 — 팀원이 하는 건 주석이지 악보 교체가 아니다', async () => {
    const { service } = harness({ leader: false });

    await expect(
      service.createManualEdit({
        actorUserId: 41n,
        practiceRoomItemId: 311n,
        expectedCurrentVersionId: 321n,
      }),
    ).rejects.toBeInstanceOf(PracticeForbiddenError);
  });

  it('커밋 뒤에 방에 알린다', async () => {
    const { realtimeEmitter, service } = harness();

    await service.createManualEdit({
      actorUserId: 41n,
      practiceRoomItemId: 311n,
      expectedCurrentVersionId: 321n,
    });

    expect(realtimeEmitter.emitToRooms).toHaveBeenCalledWith(
      ['practice:301'],
      'practice:itemVersionCreated',
      { practice_room_item_id: '311', practice_item_version_id: '322' },
    );
  });

  it('충돌로 실패하면 알리지 않는다 — 안 바뀐 걸 바뀌었다고 하면 안 된다', async () => {
    const { realtimeEmitter, service } = harness({ currentVersionId: 999n });

    await expect(
      service.createManualEdit({
        actorUserId: 41n,
        practiceRoomItemId: 311n,
        expectedCurrentVersionId: 321n,
      }),
    ).rejects.toBeInstanceOf(PracticeConflictError);
    expect(realtimeEmitter.emitToRooms).not.toHaveBeenCalled();
  });

  it('없는 곡이면 404다', async () => {
    const { client, service } = harness();
    client.practiceRoomItem.findFirst.mockResolvedValue(null);

    await expect(
      service.createManualEdit({
        actorUserId: 41n,
        practiceRoomItemId: 311n,
        expectedCurrentVersionId: 321n,
      }),
    ).rejects.toBeInstanceOf(PracticeNotFoundError);
  });
});
