import { Injectable } from '@nestjs/common';
import { PracticeRenderType, type Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  WorshipConflictError,
  WorshipNotFoundError,
  requireActiveScoreFile,
  validateWorshipId,
} from '../shared';
import {
  requireOpenPracticeRoom,
  requirePracticeRoomParticipant,
} from './practice-room-access';
import { PracticeInvariantError } from './practice.errors';

export const PRACTICE_RENDER_AGGREGATE = 'PRACTICE_ITEM_VERSION';
export const PRACTICE_RENDER_REQUESTED_EVENT = 'practiceRender.requested';

export interface RequestIntermediateRenderInput {
  actorUserId: bigint;
  practiceItemVersionId: bigint;
}

export interface RegisterPracticeRenderInput {
  practiceItemVersionId: bigint;
  fileId: bigint;
  renderType: PracticeRenderType;
  /** 자동 생성한 FINAL은 요청자가 없을 수 있다. */
  requestedByUserId?: bigint | null;
}

export interface PracticeRenderRecord {
  id: bigint;
  practiceItemVersionId: bigint;
  fileId: bigint;
  renderType: PracticeRenderType;
  requestedByUserId: bigint | null;
}

const RENDER_SELECTION = {
  id: true,
  practice_item_version_id: true,
  file_id: true,
  render_type: true,
  requested_by_user_id: true,
} as const;

/**
 * 합성 요청과 결과 등록.
 *
 * 실제 합성은 worker가 한다. `PracticeRender.file_id`가 NOT NULL이라
 * 파일 없이 행을 만들 수 없어 요청(Outbox)과 등록(행 생성)을 나눈다.
 */
@Injectable()
export class PracticeRenderService {
  constructor(private readonly prisma: PrismaService) {}

  /** 연습 중 선택 곡의 현재 버전에 중간 합성을 요청한다. 여러 건 쌓일 수 있다. */
  async requestIntermediate(input: RequestIntermediateRenderInput): Promise<void> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.practiceItemVersionId, 'practiceItemVersionId');

    await this.prisma.$transaction(async (transaction) => {
      const version = await this.requireRenderableVersion(
        transaction,
        input.practiceItemVersionId,
      );
      const owner = await requirePracticeRoomParticipant(
        transaction,
        input.actorUserId,
        version.roomId,
      );
      requireOpenPracticeRoom(owner);

      await writeRenderRequest(transaction, {
        practiceItemVersionId: version.versionId,
        renderType: PracticeRenderType.INTERMEDIATE,
        requestedByUserId: input.actorUserId,
      });
    });
  }

  /**
   * worker가 파일을 만든 뒤 결과를 등록한다.
   *
   * 현재 버전이나 OPEN 방을 요구하지 않는다. 방을 닫은 뒤 FINAL이 뒤늦게
   * 올라오는 것이 정상 흐름이기 때문이다.
   */
  async register(input: RegisterPracticeRenderInput): Promise<PracticeRenderRecord> {
    validateWorshipId(input.practiceItemVersionId, 'practiceItemVersionId');
    validateWorshipId(input.fileId, 'fileId');
    const renderType = this.validateRenderType(input.renderType);
    const requestedByUserId = input.requestedByUserId ?? null;
    if (requestedByUserId !== null) validateWorshipId(requestedByUserId, 'requestedByUserId');

    return this.prisma.$transaction(async (transaction) => {
      const version = await transaction.practiceItemVersion.findFirst({
        where: { id: input.practiceItemVersionId, deleted_at: null },
        select: { id: true },
      });
      if (version === null) {
        throw new WorshipNotFoundError('활성 연습방 곡 버전을 찾을 수 없습니다.');
      }
      await requireActiveScoreFile(transaction, input.fileId);

      if (renderType === PracticeRenderType.FINAL) {
        // 활성 FINAL은 버전당 하나다. DB에 제약이 없어 여기가 유일한 방어선이다.
        const existing = await transaction.practiceRender.findFirst({
          where: {
            practice_item_version_id: version.id,
            render_type: PracticeRenderType.FINAL,
            deleted_at: null,
          },
          select: { id: true },
        });
        if (existing !== null) {
          throw new WorshipConflictError('이 버전에는 이미 활성 FINAL 합성이 있습니다.');
        }
      }

      const created = await transaction.practiceRender.create({
        data: {
          practice_item_version_id: version.id,
          file_id: input.fileId,
          render_type: renderType,
          requested_by_user_id: requestedByUserId,
        },
        select: RENDER_SELECTION,
      });
      return this.toRecord(created);
    });
  }

  /** 합성할 수 있는 버전인지 본다. 주석과 같은 조건이다. */
  private async requireRenderableVersion(
    transaction: Prisma.TransactionClient,
    practiceItemVersionId: bigint,
  ): Promise<{ versionId: bigint; roomId: bigint }> {
    const version = await transaction.practiceItemVersion.findFirst({
      where: { id: practiceItemVersionId, deleted_at: null },
      select: {
        id: true,
        source_file_id: true,
        practiceRoomItem: {
          select: { practice_room_id: true, current_version_id: true, deleted_at: true },
        },
      },
    });
    if (version === null || version.practiceRoomItem.deleted_at !== null) {
      throw new WorshipNotFoundError('활성 연습방 곡 버전을 찾을 수 없습니다.');
    }
    if (version.source_file_id === null) {
      throw new PracticeInvariantError('악보가 없는 곡은 합성할 수 없습니다.');
    }
    if (version.practiceRoomItem.current_version_id !== version.id) {
      throw new WorshipConflictError('현재 버전이 아닙니다. 최신 버전을 다시 확인하세요.');
    }
    return { versionId: version.id, roomId: version.practiceRoomItem.practice_room_id };
  }

  private validateRenderType(renderType: PracticeRenderType): PracticeRenderType {
    if (!Object.values(PracticeRenderType).includes(renderType)) {
      throw new PracticeInvariantError('renderType은 INTERMEDIATE 또는 FINAL이어야 합니다.');
    }
    return renderType;
  }

  private toRecord(render: {
    id: bigint;
    practice_item_version_id: bigint;
    file_id: bigint;
    render_type: PracticeRenderType;
    requested_by_user_id: bigint | null;
  }): PracticeRenderRecord {
    return {
      id: render.id,
      practiceItemVersionId: render.practice_item_version_id,
      fileId: render.file_id,
      renderType: render.render_type,
      requestedByUserId: render.requested_by_user_id,
    };
  }
}

/**
 * 합성 요청을 Outbox에 남긴다. 방 종료 서비스도 같은 형식을 써야 하므로 함수로 뺀다.
 * BIGINT는 다른 이벤트와 같이 10진 문자열로 담는다.
 */
export async function writeRenderRequest(
  transaction: Prisma.TransactionClient,
  request: {
    practiceItemVersionId: bigint;
    renderType: PracticeRenderType;
    requestedByUserId: bigint | null;
  },
  now = new Date(),
): Promise<void> {
  await transaction.outboxEvent.create({
    data: {
      aggregate_type: PRACTICE_RENDER_AGGREGATE,
      aggregate_id: request.practiceItemVersionId,
      event_type: PRACTICE_RENDER_REQUESTED_EVENT,
      payload: {
        practiceItemVersionId: request.practiceItemVersionId.toString(10),
        renderType: request.renderType,
        requestedByUserId:
          request.requestedByUserId === null ? null : request.requestedByUserId.toString(10),
        occurredAt: now.toISOString(),
      },
    },
  });
}
