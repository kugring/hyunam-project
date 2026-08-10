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

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;

export interface CreateManualVersionInput {
  actorUserId: bigint;
  practiceRoomItemId: bigint;
  /** 낙관적 잠금. 지금 보고 있는 버전이 아니면 409다. */
  expectedCurrentVersionId: bigint;
  performanceKey?: string | null;
  itemNote?: string | null;
  sourceFileId?: bigint | null;
}

/**
 * 연습방 안에서 곡 정보·악보를 고친다.
 *
 * **버전은 불변이다.** 고치는 게 아니라 새 버전을 붙이고 포인터를 옮긴다 — 주석이
 * 버전에 매달려 있어 갱신하면 이전에 단 메모가 어느 시점 악보에 붙은 건지 알 수 없어진다.
 *
 * `fingerprint`는 이전 버전에서 **계승한다.** 방 안에서 아무리 고쳐도 "원본 콘티가
 * 바뀌었다"로 잡히면 안 된다 — 그건 인도자가 콘티를 고쳤을 때만 뜨는 신호다.
 */
@Injectable()
export class PracticeVersionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
    private readonly realtimeEmitter: RealtimeEmitter,
  ) {}

  async createManualEdit(
    input: CreateManualVersionInput,
  ): Promise<{ practiceItemVersionId: bigint }> {
    this.validateId(input.practiceRoomItemId, 'practiceRoomItemId');
    this.validateId(input.expectedCurrentVersionId, 'expectedCurrentVersionId');

    const created = await this.prisma.$transaction(
      async (transaction) => {
        const item = await transaction.practiceRoomItem.findFirst({
          where: { id: input.practiceRoomItemId, deleted_at: null },
          select: {
            current_version_id: true,
            practiceRoom: {
              select: { id: true, setList: { select: { worship_team_id: true } } },
            },
          },
        });
        if (item === null) throw new PracticeNotFoundError('연습방 곡을 찾을 수 없습니다.');

        // 방 안 수정은 인도자 몫이다. 팀원 메모는 주석이지 악보 교체가 아니다.
        const leader = await isWorshipLeader({
          prisma: this.prisma,
          permissionGrantService: this.permissionGrantService,
          userId: input.actorUserId,
          worshipTeamId: item.practiceRoom.setList.worship_team_id,
        });
        if (!leader) throw new PracticeForbiddenError('연습방 곡을 고칠 권한이 없습니다.');

        if (item.current_version_id !== input.expectedCurrentVersionId) {
          throw new PracticeConflictError(
            '다른 사람이 먼저 고쳤습니다. 새로고침하고 다시 시도해 주세요.',
          );
        }

        const previous = await transaction.practiceItemVersion.findFirst({
          where: { id: input.expectedCurrentVersionId },
          select: {
            id: true,
            version_number: true,
            source_fingerprint: true,
            source_file_id: true,
            title_snapshot: true,
            artist_snapshot: true,
            sort_order: true,
            performance_key: true,
            tempo_note: true,
            repeat_note: true,
            item_note: true,
          },
        });
        if (previous === null) throw new PracticeNotFoundError('곡 버전을 찾을 수 없습니다.');

        const created = await transaction.practiceItemVersion.create({
          data: {
            practice_room_item_id: input.practiceRoomItemId,
            previous_version_id: previous.id,
            version_source: PracticeVersionSource.MANUAL_EDIT,
            version_number: previous.version_number + 1,
            // 계승한다. 원본 변경 diff를 만들지 않기 위해서다.
            source_fingerprint: previous.source_fingerprint,
            source_file_id:
              input.sourceFileId === undefined ? previous.source_file_id : input.sourceFileId,
            title_snapshot: previous.title_snapshot,
            artist_snapshot: previous.artist_snapshot,
            sort_order: previous.sort_order,
            performance_key:
              input.performanceKey === undefined ? previous.performance_key : input.performanceKey,
            tempo_note: previous.tempo_note,
            repeat_note: previous.repeat_note,
            item_note: input.itemNote === undefined ? previous.item_note : input.itemNote,
            created_by_user_id: input.actorUserId,
          },
          select: { id: true },
        });

        // 포인터 교체도 기대 버전을 조건에 남긴다. 트랜잭션 밖 경합까지 막는다.
        const swapped = await transaction.practiceRoomItem.updateMany({
          where: {
            id: input.practiceRoomItemId,
            current_version_id: input.expectedCurrentVersionId,
          },
          data: { current_version_id: created.id },
        });
        if (swapped.count === 0) {
          throw new PracticeConflictError('다른 사람이 먼저 고쳤습니다.');
        }

        return { practiceItemVersionId: created.id, practiceRoomId: item.practiceRoom.id };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    /*
     * 방에 있는 사람에게 알린다. **커밋 뒤에 쏜다** — 트랜잭션 안에서 발행하면
     * 롤백됐는데 화면만 새 버전을 보는 상태가 남는다.
     */
    try {
      this.realtimeEmitter.emitToRooms(
        [practiceRoomName(created.practiceRoomId)],
        'practice:itemVersionCreated',
        {
          practice_room_item_id: input.practiceRoomItemId.toString(),
          practice_item_version_id: created.practiceItemVersionId.toString(),
        },
      );
    } catch {
      /* 소켓이 없는 환경(테스트 등) — 발행 실패로 요청을 깨지 않는다 */
    }

    return { practiceItemVersionId: created.practiceItemVersionId };
  }

  private validateId(value: bigint, field: string): void {
    if (value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new PracticeInputError(`${field}가 올바르지 않습니다.`);
    }
  }
}
