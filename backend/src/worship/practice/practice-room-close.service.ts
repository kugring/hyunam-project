import { Injectable } from '@nestjs/common';
import { PracticeRenderType, PracticeRoomStatus } from '@prisma/client';

import { PrismaService } from '@/common/database';

import { WorshipConflictError, validateWorshipId, validateWorshipNow } from '../shared';
import { writeRenderRequest } from './practice-render.service';
import {
  requireOpenPracticeRoom,
  requirePracticeRoomManageGrant,
} from './practice-room-access';

export interface ClosePracticeRoomInput {
  actorUserId: bigint;
  practiceRoomId: bigint;
}

export interface ClosePracticeRoomResult {
  practiceRoomId: bigint;
  closedAt: Date;
  /** FINAL 합성을 요청한 곡 수. 악보가 없는 곡은 빠진다. */
  requestedFinalCount: number;
  /** 악보가 없어 합성하지 못한 곡 수. 방은 그대로 닫힌다. */
  skippedWithoutScoreCount: number;
}

/**
 * 연습방 종료.
 *
 * 기술스펙 §10.2대로 상태 변경과 각 활성 곡의 FINAL 요청을 한 트랜잭션에 기록한다.
 * 실제 합성은 worker가 하고 결과는 PracticeRenderService.register로 들어온다.
 */
@Injectable()
export class PracticeRoomCloseService {
  constructor(private readonly prisma: PrismaService) {}

  async close(
    input: ClosePracticeRoomInput,
    now = new Date(),
  ): Promise<ClosePracticeRoomResult> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.practiceRoomId, 'practiceRoomId');
    validateWorshipNow(now);

    return this.prisma.$transaction(async (transaction) => {
      const owner = await requirePracticeRoomManageGrant(
        transaction,
        input.actorUserId,
        input.practiceRoomId,
      );
      requireOpenPracticeRoom(owner);

      // OPEN일 때만 닫는다. 동시에 두 번 닫아도 한 번만 통과한다.
      const closed = await transaction.practiceRoom.updateMany({
        where: {
          id: owner.roomId,
          status: PracticeRoomStatus.OPEN,
          deleted_at: null,
        },
        data: { status: PracticeRoomStatus.CLOSED, closed_at: now },
      });
      if (closed.count !== 1) {
        throw new WorshipConflictError('연습방이 이미 종료됐습니다.');
      }

      const items = await transaction.practiceRoomItem.findMany({
        where: { practice_room_id: owner.roomId, deleted_at: null },
        select: {
          currentVersion: { select: { id: true, source_file_id: true } },
        },
      });

      let requestedFinalCount = 0;
      let skippedWithoutScoreCount = 0;
      for (const item of items) {
        // 악보가 없으면 그릴 바탕이 없어 합성할 수 없다. 방은 그대로 닫는다.
        if (item.currentVersion === null || item.currentVersion.source_file_id === null) {
          skippedWithoutScoreCount += 1;
          continue;
        }
        await writeRenderRequest(
          transaction,
          {
            practiceItemVersionId: item.currentVersion.id,
            renderType: PracticeRenderType.FINAL,
            // 자동 생성이라 요청자를 남기지 않는다. 방을 닫은 사람은 감사 대상이 아니다.
            requestedByUserId: null,
          },
          now,
        );
        requestedFinalCount += 1;
      }

      return {
        practiceRoomId: owner.roomId,
        closedAt: now,
        requestedFinalCount,
        skippedWithoutScoreCount,
      };
    });
  }
}
