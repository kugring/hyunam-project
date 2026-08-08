import { Injectable } from '@nestjs/common';
import {
  CueKind,
  Prisma,
  PracticeRoomStatus,
  PracticeVersionSource,
} from '@prisma/client';

import { PrismaService } from '@/common/database';
import { PermissionGrantService } from '@/identity/auth';

import { isWorshipLeader } from '../teams/worship-leader';
import {
  buildExitSignature,
  buildTrackStepSignature,
  computePracticeSourceFingerprint,
} from './practice-fingerprint';
import {
  PracticeForbiddenError,
  PracticeInputError,
  PracticeNotFoundError,
} from './practice.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;

export interface OpenPracticeRoomInput {
  actorUserId: bigint;
  setListId: bigint;
}

/**
 * 연습방은 `SetList` 전체를 여는 시점에 스냅샷한다.
 *
 * 성가대 통합(D-1)으로 참조가 하나가 되어 구 `praise_setlist_id`·`choir_setlist_id`
 * 이중 nullable FK가 `set_list_id NOT NULL` 하나가 되었다.
 *
 * **스냅샷 대상은 `kind=TRACK`인 Cue만이다.** 멘트·기도는 악보가 없어 항목을 만들지 않는다.
 * 만들면 악보 없는 빈 항목이 목록에 섞여 연습 흐름을 끊는다.
 */
@Injectable()
export class PracticeRoomService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
  ) {}

  async open(
    input: OpenPracticeRoomInput,
    now: Date,
  ): Promise<{ practiceRoomId: bigint; itemCount: number }> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.setListId, 'setListId');

    return this.prisma.$transaction(
      async (transaction) => {
        const setList = await transaction.setList.findFirst({
          where: { id: input.setListId, deleted_at: null },
          select: {
            worship_team_id: true,
            worshipTeam: { select: { team_id: true, deleted_at: true } },
          },
        });
        if (setList === null) throw new PracticeNotFoundError('콘티를 찾을 수 없습니다.');
        if (setList.worshipTeam.deleted_at !== null) {
          throw new PracticeNotFoundError('찬양팀을 찾을 수 없습니다.');
        }

        const allowed = await isWorshipLeader({
          prisma: this.prisma,
          permissionGrantService: this.permissionGrantService,
          userId: input.actorUserId,
          worshipTeamId: setList.worship_team_id,
        });
        if (!allowed) throw new PracticeForbiddenError('연습방을 열 권한이 없습니다.');

        const cues = await this.loadTrackCues(transaction, input.setListId);
        if (cues.length === 0) {
          throw new PracticeInputError('곡이 하나도 없는 콘티로는 연습방을 열 수 없습니다.');
        }

        const room = await transaction.practiceRoom.create({
          data: {
            team_id: setList.worshipTeam.team_id,
            set_list_id: input.setListId,
            status: PracticeRoomStatus.OPEN,
            opened_by_user_id: input.actorUserId,
            opened_at: now,
          },
          select: { id: true },
        });

        for (const cue of cues) {
          const item = await transaction.practiceRoomItem.create({
            data: { practice_room_id: room.id, cue_id: cue.id },
            select: { id: true },
          });
          const version = await transaction.practiceItemVersion.create({
            data: {
              practice_room_item_id: item.id,
              version_source: PracticeVersionSource.SETLIST_SNAPSHOT,
              version_number: 1,
              source_fingerprint: cue.fingerprint,
              source_file_id: cue.fileId,
              title_snapshot: cue.title,
              artist_snapshot: cue.artist,
              sort_order: cue.sortOrder,
              performance_key: cue.performanceKey,
              item_note: cue.itemNote,
              created_by_user_id: input.actorUserId,
            },
            select: { id: true },
          });
          // 커밋 시점에 current_version_id가 비어 있는 곡은 없어야 한다.
          await transaction.practiceRoomItem.updateMany({
            where: { id: item.id },
            data: { current_version_id: version.id },
          });
        }

        return { practiceRoomId: room.id, itemCount: cues.length };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async close(input: { actorUserId: bigint; practiceRoomId: bigint }, now: Date): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.practiceRoomId, 'practiceRoomId');

    await this.prisma.$transaction(
      async (transaction) => {
        const room = await transaction.practiceRoom.findFirst({
          where: { id: input.practiceRoomId, status: PracticeRoomStatus.OPEN, deleted_at: null },
          select: { setList: { select: { worship_team_id: true } } },
        });
        if (room === null) throw new PracticeNotFoundError('열린 연습방을 찾을 수 없습니다.');

        const allowed = await isWorshipLeader({
          prisma: this.prisma,
          permissionGrantService: this.permissionGrantService,
          userId: input.actorUserId,
          worshipTeamId: room.setList.worship_team_id,
        });
        if (!allowed) throw new PracticeForbiddenError('연습방을 닫을 권한이 없습니다.');

        await transaction.practiceRoom.updateMany({
          where: { id: input.practiceRoomId, status: PracticeRoomStatus.OPEN },
          data: { status: PracticeRoomStatus.CLOSED, closed_at: now },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  /**
   * 스냅샷 원본을 모은다. 곡 제목·아티스트는 `Song`·`Rendition`에서 가져오고
   * 악보는 그 출처본의 첫 악보를 쓴다(`Cue.rendition_id`가 비면 대표 출처본).
   */
  private async loadTrackCues(
    transaction: Prisma.TransactionClient,
    setListId: bigint,
  ): Promise<
    Array<{
      id: bigint;
      title: string;
      artist: string | null;
      sortOrder: number;
      performanceKey: string | null;
      itemNote: string | null;
      fileId: bigint | null;
      fingerprint: string;
    }>
  > {
    const cues = await transaction.cue.findMany({
      where: { set_list_id: setListId, kind: CueKind.TRACK, deleted_at: null },
      orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        sort_order: true,
        performance_key: true,
        note: true,
        exit_type: true,
        exit_key: true,
        exit_note: true,
        song: { select: { primary_title: true } },
        rendition: {
          select: {
            artist: true,
            scores: {
              where: { deleted_at: null },
              orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
              take: 1,
              select: { file: { select: { id: true, checksum: true } } },
            },
          },
        },
        trackSteps: {
          where: { deleted_at: null },
          orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
          select: {
            label: true,
            repeat_count: true,
            part: { select: { code: true } },
          },
        },
      },
    });

    return cues.map((cue) => {
      const score = cue.rendition?.scores[0] ?? null;
      const trackSteps = cue.trackSteps.map((step) =>
        buildTrackStepSignature({
          partCode: step.part?.code ?? null,
          label: step.label,
          repeatCount: step.repeat_count,
        }),
      );
      const title = cue.song?.primary_title ?? '(제목 없음)';
      const artist = cue.rendition?.artist ?? null;

      return {
        id: cue.id,
        title,
        artist,
        sortOrder: cue.sort_order,
        performanceKey: cue.performance_key,
        itemNote: cue.note,
        fileId: score?.file.id ?? null,
        fingerprint: computePracticeSourceFingerprint({
          cueId: cue.id,
          title,
          artist,
          sortOrder: cue.sort_order,
          performanceKey: cue.performance_key,
          itemNote: cue.note,
          exitSignature: buildExitSignature({
            exitType: cue.exit_type,
            exitKey: cue.exit_key,
            exitNote: cue.exit_note,
          }),
          trackSteps,
          fileId: score?.file.id ?? null,
          fileChecksum: score?.file.checksum ?? null,
        }),
      };
    });
  }

  private validateId(value: bigint, field: string): void {
    if (value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new PracticeInputError(`${field}가 올바르지 않습니다.`);
    }
  }
}
