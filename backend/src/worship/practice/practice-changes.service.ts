import { Injectable } from '@nestjs/common';
import { Prisma, PracticeVersionSource } from '@prisma/client';

import { PrismaService } from '@/common/database';
import { practiceRoom as practiceRoomName, RealtimeEmitter } from '@/common/realtime';
import { PermissionGrantService } from '@/identity/auth';

import { isWorshipLeader } from '../teams/worship-leader';
import {
  PracticeConflictError,
  PracticeForbiddenError,
  PracticeInputError,
  PracticeNotFoundError,
} from './practice.errors';
import { loadPracticeSourceCues, type PracticeSourceCue } from './practice-source';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;

export type PracticeChangeKind = 'ADDED' | 'REMOVED' | 'CHANGED';

export interface PracticeSetListChange {
  kind: PracticeChangeKind;
  cue_id: string;
  /** ADDED에는 아직 항목이 없다. */
  practice_room_item_id: string | null;
  title: string;
  artist: string | null;
}

export interface PracticeSetListChangeView {
  practice_room_id: string;
  changes: PracticeSetListChange[];
  /** 가져오기가 요구하는 값. 그 사이 원본이 또 바뀌면 어긋나 409가 된다. */
  expected_change_count: number;
}

/**
 * 원본 콘티와 연습방 스냅샷의 차이.
 *
 * 연습방은 연 시점을 얼려 둔다. 인도자가 콘티를 고쳐도 연습 중인 화면이 발밑에서
 * 바뀌지 않아야 하기 때문이다(재설계 §6). 그래서 원본 변경은 **미리보기 → 명시적
 * 가져오기** 두 단계로만 들어온다.
 *
 * 비교 기준은 `source_fingerprint` 하나다. MANUAL_EDIT 버전은 fingerprint를 계승하므로
 * 방 안에서 아무리 고쳐도 "원본이 바뀌었다"로 잡히지 않는다.
 */
@Injectable()
export class PracticeChangesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
    private readonly realtimeEmitter: RealtimeEmitter,
  ) {}

  async preview(
    actorUserId: bigint,
    practiceRoomId: bigint,
  ): Promise<PracticeSetListChangeView> {
    this.validateId(actorUserId, 'actorUserId');
    this.validateId(practiceRoomId, 'practiceRoomId');

    const room = await this.loadRoom(this.prisma, practiceRoomId);
    await this.requireLeader(actorUserId, room.worshipTeamId);

    const cues = await loadPracticeSourceCues(this.prisma, room.setListId);
    const changes = this.diff(cues, room.items);

    return {
      practice_room_id: practiceRoomId.toString(),
      changes,
      expected_change_count: changes.length,
    };
  }

  /**
   * 확인한 변경만 방으로 가져온다.
   *
   * `expectedChangeCount`는 낙관적 잠금이다. 미리보기를 본 뒤 인도자가 콘티를 또
   * 고쳤다면 사용자가 승인한 것과 다른 내용이 들어가므로 409로 되돌린다.
   */
  async import(
    input: { actorUserId: bigint; practiceRoomId: bigint; expectedChangeCount: number },
    now: Date,
  ): Promise<{ applied: number }> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.practiceRoomId, 'practiceRoomId');
    if (!Number.isInteger(input.expectedChangeCount) || input.expectedChangeCount < 0) {
      throw new PracticeInputError('expected_change_count가 올바르지 않습니다.');
    }

    const result = await this.prisma.$transaction(
      async (transaction) => {
        const room = await this.loadRoom(transaction, input.practiceRoomId);
        await this.requireLeader(input.actorUserId, room.worshipTeamId);

        const cues = await loadPracticeSourceCues(transaction, room.setListId);
        const changes = this.diff(cues, room.items);
        if (changes.length !== input.expectedChangeCount) {
          throw new PracticeConflictError(
            '콘티가 그 사이 또 바뀌었습니다. 변경 내용을 다시 확인해 주세요.',
          );
        }
        // 차이가 없으면 새 버전을 만들지 않는다. 같은 변경을 두 번 눌러도 안전해야 한다.
        if (changes.length === 0) return { applied: 0 };

        const byCueId = new Map(cues.map((cue) => [cue.cueId.toString(), cue]));
        for (const change of changes) {
          if (change.kind === 'REMOVED') {
            await transaction.practiceRoomItem.updateMany({
              where: { id: BigInt(change.practice_room_item_id!), deleted_at: null },
              data: { deleted_at: now },
            });
            continue;
          }

          const cue = byCueId.get(change.cue_id)!;
          const itemId =
            change.kind === 'ADDED'
              ? (
                  await transaction.practiceRoomItem.create({
                    data: { practice_room_id: input.practiceRoomId, cue_id: cue.cueId },
                    select: { id: true },
                  })
                ).id
              : BigInt(change.practice_room_item_id!);

          await this.appendVersion(transaction, {
            itemId,
            cue,
            actorUserId: input.actorUserId,
          });
        }

        await transaction.outboxEvent.create({
          data: {
            aggregate_type: 'PRACTICE_ROOM',
            aggregate_id: input.practiceRoomId,
            event_type: 'practice.setlistChanges.imported',
            payload: {
              practiceRoomId: input.practiceRoomId.toString(),
              appliedCount: changes.length,
              occurredAt: now.toISOString(),
            },
          },
        });

        return { applied: changes.length };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    /*
     * 방에 있는 사람에게 알린다. **커밋 뒤에 쏜다** — 트랜잭션 안에서 발행하면
     * 롤백됐는데 화면만 바뀐 상태가 남는다.
     *
     * 실패해도 가져오기 자체를 되돌리지 않는다. 알림이 못 갔다고 이미 반영된 콘티를
     * 물릴 수는 없고, 화면은 새로고침하면 맞다.
     */
    if (result.applied > 0) {
      this.announce(input.practiceRoomId, result.applied);
    }
    return result;
  }

  private announce(practiceRoomId: bigint, applied: number): void {
    try {
      this.realtimeEmitter.emitToRooms(
        [practiceRoomName(practiceRoomId)],
        'practice:setlistChangesImported',
        { practice_room_id: practiceRoomId.toString(), applied_count: applied },
      );
    } catch {
      /* 서버가 아직 안 떴거나 소켓이 없는 환경(테스트 등) — 발행 실패로 요청을 깨지 않는다 */
    }
  }

  /**
   * 새 `SETLIST_SYNC` 버전을 붙이고 현재 버전 포인터를 옮긴다.
   *
   * 버전은 불변이라 갱신이 아니라 추가다. 주석은 버전에 매달려 있으므로 이렇게 해야
   * 이전 버전에 단 메모가 남는다.
   */
  private async appendVersion(
    transaction: Prisma.TransactionClient,
    input: { itemId: bigint; cue: PracticeSourceCue; actorUserId: bigint },
  ): Promise<void> {
    const previous = await transaction.practiceItemVersion.findFirst({
      where: { practice_room_item_id: input.itemId },
      orderBy: { version_number: 'desc' },
      select: { id: true, version_number: true },
    });

    const version = await transaction.practiceItemVersion.create({
      data: {
        practice_room_item_id: input.itemId,
        previous_version_id: previous?.id ?? null,
        version_source: PracticeVersionSource.SETLIST_SYNC,
        version_number: (previous?.version_number ?? 0) + 1,
        source_fingerprint: input.cue.fingerprint,
        source_file_id: input.cue.fileId,
        title_snapshot: input.cue.title,
        artist_snapshot: input.cue.artist,
        sort_order: input.cue.sortOrder,
        performance_key: input.cue.performanceKey,
        item_note: input.cue.itemNote,
        created_by_user_id: input.actorUserId,
      },
      select: { id: true },
    });

    await transaction.practiceRoomItem.updateMany({
      where: { id: input.itemId },
      data: { current_version_id: version.id },
    });
  }

  /**
   * fingerprint 하나로 세 갈래를 가른다. 원본에만 있으면 ADDED, 방에만 있으면 REMOVED,
   * 양쪽에 있는데 요약이 다르면 CHANGED다.
   */
  private diff(
    cues: PracticeSourceCue[],
    items: Array<{ id: bigint; cueId: bigint; fingerprint: string | null; title: string }>,
  ): PracticeSetListChange[] {
    const itemByCueId = new Map(items.map((item) => [item.cueId.toString(), item]));
    const changes: PracticeSetListChange[] = [];

    for (const cue of cues) {
      const item = itemByCueId.get(cue.cueId.toString());
      if (item === undefined) {
        changes.push({
          kind: 'ADDED',
          cue_id: cue.cueId.toString(),
          practice_room_item_id: null,
          title: cue.title,
          artist: cue.artist,
        });
        continue;
      }
      if (item.fingerprint !== cue.fingerprint) {
        changes.push({
          kind: 'CHANGED',
          cue_id: cue.cueId.toString(),
          practice_room_item_id: item.id.toString(),
          title: cue.title,
          artist: cue.artist,
        });
      }
    }

    const sourceCueIds = new Set(cues.map((cue) => cue.cueId.toString()));
    for (const item of items) {
      if (sourceCueIds.has(item.cueId.toString())) continue;
      changes.push({
        kind: 'REMOVED',
        cue_id: item.cueId.toString(),
        practice_room_item_id: item.id.toString(),
        title: item.title,
        artist: null,
      });
    }

    return changes;
  }

  private async loadRoom(
    client: Prisma.TransactionClient | PrismaService,
    practiceRoomId: bigint,
  ): Promise<{
    setListId: bigint;
    worshipTeamId: bigint;
    items: Array<{ id: bigint; cueId: bigint; fingerprint: string | null; title: string }>;
  }> {
    const room = await client.practiceRoom.findFirst({
      where: { id: practiceRoomId, deleted_at: null },
      select: {
        set_list_id: true,
        setList: { select: { worship_team_id: true } },
        items: {
          where: { deleted_at: null },
          select: {
            id: true,
            cue_id: true,
            currentVersion: { select: { source_fingerprint: true, title_snapshot: true } },
          },
        },
      },
    });
    if (room === null) throw new PracticeNotFoundError('연습방을 찾을 수 없습니다.');

    return {
      setListId: room.set_list_id,
      worshipTeamId: room.setList.worship_team_id,
      items: room.items.map((item) => ({
        id: item.id,
        cueId: item.cue_id,
        fingerprint: item.currentVersion?.source_fingerprint ?? null,
        title: item.currentVersion?.title_snapshot ?? '(제목 없음)',
      })),
    };
  }

  private async requireLeader(actorUserId: bigint, worshipTeamId: bigint): Promise<void> {
    const allowed = await isWorshipLeader({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      userId: actorUserId,
      worshipTeamId,
    });
    if (!allowed) throw new PracticeForbiddenError('콘티 변경을 다룰 권한이 없습니다.');
  }

  private validateId(value: bigint, field: string): void {
    if (value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new PracticeInputError(`${field}가 올바르지 않습니다.`);
    }
  }
}
