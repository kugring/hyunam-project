import type { PrismaService } from '@/common/database';
import type { RealtimeEmitter } from '@/common/realtime';
import type { PermissionGrantService } from '@/identity/auth';

import { PracticeChangesService } from './practice-changes.service';
import { computePracticeSourceFingerprint } from './practice-fingerprint';
import { PracticeConflictError, PracticeForbiddenError } from './practice.errors';

const NOW = new Date('2026-08-08T00:00:00.000Z');

function trackCue(id: bigint, over: { note?: string | null } = {}) {
  return {
    id,
    sort_order: 1,
    performance_key: 'D',
    note: over.note ?? null,
    exit_type: 'STOP',
    exit_key: null,
    exit_note: null,
    song: { primary_title: '주 은혜임을' },
    rendition: { artist: '마커스워십', scores: [{ file: { id: 201n, checksum: 'abc' } }] },
    trackSteps: [],
  };
}

/** 서비스가 실제로 만드는 것과 같은 fingerprint. 손으로 적으면 테스트가 거짓말한다. */
function fingerprintOf(cueId: bigint, itemNote: string | null) {
  return computePracticeSourceFingerprint({
    cueId,
    title: '주 은혜임을',
    artist: '마커스워십',
    sortOrder: 1,
    performanceKey: 'D',
    itemNote,
    exitSignature: 'STOP||',
    trackSteps: [],
    fileId: 201n,
    fileChecksum: 'abc',
  });
}

function harness(options: {
  cues: ReturnType<typeof trackCue>[];
  items: Array<{ id: bigint; cue_id: bigint; fingerprint: string | null }>;
  leader?: boolean;
}) {
  const client = {
    practiceRoom: {
      findFirst: jest.fn().mockResolvedValue({
        set_list_id: 71n,
        setList: { worship_team_id: 31n },
        items: options.items.map((item) => ({
          id: item.id,
          cue_id: item.cue_id,
          currentVersion:
            item.fingerprint === null
              ? null
              : { source_fingerprint: item.fingerprint, title_snapshot: '주 은혜임을' },
        })),
      }),
    },
    cue: { findMany: jest.fn().mockResolvedValue(options.cues) },
    practiceRoomItem: {
      create: jest.fn().mockResolvedValue({ id: 399n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    practiceItemVersion: {
      findFirst: jest.fn().mockResolvedValue({ id: 321n, version_number: 1 }),
      create: jest.fn().mockResolvedValue({ id: 322n }),
    },
    outboxEvent: { create: jest.fn().mockResolvedValue({ id: 1n }) },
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
    service: new PracticeChangesService(prisma, grants, realtimeEmitter),
  };
}

describe('PracticeChangesService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('원본과 스냅샷이 같으면 변경이 없다', async () => {
    const { service } = harness({
      cues: [trackCue(61n)],
      items: [{ id: 311n, cue_id: 61n, fingerprint: fingerprintOf(61n, null) }],
    });

    const view = await service.preview(1n, 301n);

    expect(view.changes).toEqual([]);
    expect(view.expected_change_count).toBe(0);
  });

  it('원본에만 있는 곡은 ADDED, 방에만 있는 곡은 REMOVED다', async () => {
    const { service } = harness({
      cues: [trackCue(62n)],
      items: [{ id: 311n, cue_id: 61n, fingerprint: fingerprintOf(61n, null) }],
    });

    const view = await service.preview(1n, 301n);

    expect(view.changes.map((change) => change.kind).sort()).toEqual(['ADDED', 'REMOVED']);
    expect(view.changes.find((change) => change.kind === 'ADDED')?.practice_room_item_id).toBeNull();
    expect(view.changes.find((change) => change.kind === 'REMOVED')?.practice_room_item_id).toBe(
      '311',
    );
  });

  it('같은 곡이라도 원본 메모가 바뀌면 CHANGED다', async () => {
    const { service } = harness({
      cues: [trackCue(61n, { note: '2절부터 셋잇단' })],
      items: [{ id: 311n, cue_id: 61n, fingerprint: fingerprintOf(61n, null) }],
    });

    const view = await service.preview(1n, 301n);

    expect(view.changes).toEqual([
      {
        kind: 'CHANGED',
        cue_id: '61',
        practice_room_item_id: '311',
        title: '주 은혜임을',
        artist: '마커스워십',
      },
    ]);
  });

  it('인도자가 아니면 미리보기부터 막는다', async () => {
    const { service } = harness({ cues: [trackCue(61n)], items: [], leader: false });

    await expect(service.preview(1n, 301n)).rejects.toBeInstanceOf(PracticeForbiddenError);
  });

  it('미리보기 이후 콘티가 또 바뀌면 409로 되돌린다', async () => {
    const { service } = harness({
      cues: [trackCue(61n, { note: '바뀜' })],
      items: [{ id: 311n, cue_id: 61n, fingerprint: fingerprintOf(61n, null) }],
    });

    await expect(
      service.import(
        { actorUserId: 1n, practiceRoomId: 301n, expectedChangeCount: 5 },
        NOW,
      ),
    ).rejects.toBeInstanceOf(PracticeConflictError);
  });

  it('변경이 없으면 새 버전을 만들지 않는다', async () => {
    const { client, service } = harness({
      cues: [trackCue(61n)],
      items: [{ id: 311n, cue_id: 61n, fingerprint: fingerprintOf(61n, null) }],
    });

    const result = await service.import(
      { actorUserId: 1n, practiceRoomId: 301n, expectedChangeCount: 0 },
      NOW,
    );

    expect(result).toEqual({ applied: 0 });
    expect(client.practiceItemVersion.create).not.toHaveBeenCalled();
    expect(client.outboxEvent.create).not.toHaveBeenCalled();
  });

  it('CHANGED는 갱신이 아니라 SETLIST_SYNC 새 버전으로 붙고 포인터가 옮겨간다', async () => {
    const { client, service } = harness({
      cues: [trackCue(61n, { note: '2절부터 셋잇단' })],
      items: [{ id: 311n, cue_id: 61n, fingerprint: fingerprintOf(61n, null) }],
    });

    const result = await service.import(
      { actorUserId: 1n, practiceRoomId: 301n, expectedChangeCount: 1 },
      NOW,
    );

    expect(result).toEqual({ applied: 1 });
    const created = client.practiceItemVersion.create.mock.calls[0][0].data;
    expect(created).toMatchObject({
      practice_room_item_id: 311n,
      previous_version_id: 321n,
      version_source: 'SETLIST_SYNC',
      version_number: 2,
      item_note: '2절부터 셋잇단',
    });
    expect(client.practiceRoomItem.updateMany).toHaveBeenCalledWith({
      where: { id: 311n },
      data: { current_version_id: 322n },
    });
    expect(client.outboxEvent.create).toHaveBeenCalled();
  });

  it('REMOVED는 항목을 소프트 삭제하고 새 버전을 만들지 않는다', async () => {
    const { client, service } = harness({
      cues: [],
      items: [{ id: 311n, cue_id: 61n, fingerprint: fingerprintOf(61n, null) }],
    });

    await service.import(
      { actorUserId: 1n, practiceRoomId: 301n, expectedChangeCount: 1 },
      NOW,
    );

    expect(client.practiceRoomItem.updateMany).toHaveBeenCalledWith({
      where: { id: 311n, deleted_at: null },
      data: { deleted_at: NOW },
    });
    expect(client.practiceItemVersion.create).not.toHaveBeenCalled();
  });

  it('가져온 게 있으면 커밋 뒤에 방에 알린다', async () => {
    const { realtimeEmitter, service } = harness({
      cues: [trackCue(61n, { note: '2절부터 셋잇단' })],
      items: [{ id: 311n, cue_id: 61n, fingerprint: fingerprintOf(61n, null) }],
    });

    await service.import({ actorUserId: 1n, practiceRoomId: 301n, expectedChangeCount: 1 }, NOW);

    expect(realtimeEmitter.emitToRooms).toHaveBeenCalledWith(
      ['practice:301'],
      'practice:setlistChangesImported',
      { practice_room_id: '301', applied_count: 1 },
    );
  });

  it('가져올 게 없으면 알리지 않는다', async () => {
    const { realtimeEmitter, service } = harness({
      cues: [trackCue(61n)],
      items: [{ id: 311n, cue_id: 61n, fingerprint: fingerprintOf(61n, null) }],
    });

    await service.import({ actorUserId: 1n, practiceRoomId: 301n, expectedChangeCount: 0 }, NOW);

    expect(realtimeEmitter.emitToRooms).not.toHaveBeenCalled();
  });

  it('ADDED는 항목을 만들고 v1 버전을 붙인다', async () => {
    const { client, service } = harness({ cues: [trackCue(62n)], items: [] });

    client.practiceItemVersion.findFirst.mockResolvedValue(null);

    await service.import(
      { actorUserId: 1n, practiceRoomId: 301n, expectedChangeCount: 1 },
      NOW,
    );

    expect(client.practiceRoomItem.create).toHaveBeenCalledWith({
      data: { practice_room_id: 301n, cue_id: 62n },
      select: { id: true },
    });
    expect(client.practiceItemVersion.create.mock.calls[0][0].data).toMatchObject({
      practice_room_item_id: 399n,
      previous_version_id: null,
      version_number: 1,
    });
  });
});
