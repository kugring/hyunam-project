import { Injectable } from '@nestjs/common';
import { PartCode, Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import { SongConflictError, SongForbiddenError, SongInputError, SongNotFoundError } from './song.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const ARTIST_MAX = 150;
const KEY_MAX = 20;
const URL_MAX = 500;
const NOTE_MAX = 200;
const LABEL_MAX = 60;
const DURATION_MIN = 1;
const DURATION_MAX = 36_000;

export interface CreateRenditionInput {
  actorUserId: bigint;
  songId: bigint;
  artist?: string | null;
  originalKey?: string | null;
  durationSeconds?: number | null;
  youtubeUrl?: string | null;
  sourceNote?: string | null;
  isPrimary?: boolean;
}

export interface AddRenditionScoreInput {
  actorUserId: bigint;
  renditionId: bigint;
  fileId: bigint;
  /** **이 악보 파일의 코드 키.** 같은 출처본이라도 키별 악보가 따로 있다. */
  key?: string | null;
  pageCount?: number | null;
}

export interface ReplacePartsInput {
  actorUserId: bigint;
  renditionId: bigint;
  parts: Array<{ code: PartCode; label?: string | null; note?: string | null }>;
}

/**
 * `Rendition`은 출처본이다. 같은 곡을 여러 아티스트·CCM 밴드가 리메이크하고
 * **출처마다 코드 키가 다르기 때문에** 키·악보·유튜브·러닝타임이 여기 붙는다(§4.5).
 *
 * 키는 세 층에서 뜻이 다르다.
 * - `Rendition.original_key` — 이 출처본의 원곡 키
 * - `RenditionScore.key` — 그 악보 파일의 키
 * - `Cue.performance_key` — 이번 예배에서 실제로 연주할 키
 *
 * `Part`도 `Song`이 아니라 여기 속한다. 리메이크는 브릿지가 추가되는 등 구조가 달라진다.
 */
@Injectable()
export class RenditionService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateRenditionInput): Promise<{ renditionId: bigint }> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.songId, 'songId');
    const artist = this.normalizeNullable(input.artist, ARTIST_MAX, 'artist');
    const originalKey = this.normalizeNullable(input.originalKey, KEY_MAX, 'original_key');
    const youtubeUrl = this.normalizeUrl(input.youtubeUrl);
    const sourceNote = this.normalizeNullable(input.sourceNote, NOTE_MAX, 'source_note');
    const durationSeconds = this.normalizeDuration(input.durationSeconds);
    const isPrimary = input.isPrimary ?? false;

    return this.prisma.$transaction(
      async (transaction) => {
        await this.requireCatalogManager(transaction, input.actorUserId);
        const song = await transaction.song.findFirst({
          where: { id: input.songId, deleted_at: null },
          select: { id: true },
        });
        if (song === null) throw new SongNotFoundError('곡을 찾을 수 없습니다.');

        if (isPrimary) await this.clearPrimary(transaction, input.songId, null);

        const created = await transaction.rendition.create({
          data: {
            song_id: input.songId,
            artist,
            original_key: originalKey,
            duration_seconds: durationSeconds,
            youtube_url: youtubeUrl,
            source_note: sourceNote,
            is_primary: isPrimary,
          },
          select: { id: true },
        });
        return { renditionId: created.id };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  /** 한 곡에 대표 출처본은 최대 하나다. 새로 지정하면 기존 것을 내린다. */
  async setPrimary(input: { actorUserId: bigint; renditionId: bigint }): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.renditionId, 'renditionId');

    await this.prisma.$transaction(
      async (transaction) => {
        await this.requireCatalogManager(transaction, input.actorUserId);
        const rendition = await transaction.rendition.findFirst({
          where: { id: input.renditionId, deleted_at: null },
          select: { song_id: true },
        });
        if (rendition === null) throw new SongNotFoundError('출처본을 찾을 수 없습니다.');

        await this.clearPrimary(transaction, rendition.song_id, input.renditionId);
        await transaction.rendition.updateMany({
          where: { id: input.renditionId, deleted_at: null },
          data: { is_primary: true },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async addScore(input: AddRenditionScoreInput): Promise<{ scoreId: bigint }> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.renditionId, 'renditionId');
    this.validateId(input.fileId, 'fileId');
    const key = this.normalizeNullable(input.key, KEY_MAX, 'key');
    const pageCount = this.normalizePageCount(input.pageCount);

    return this.prisma.$transaction(
      async (transaction) => {
        await this.requireCatalogManager(transaction, input.actorUserId);
        await this.requireActiveRendition(transaction, input.renditionId);

        const file = await transaction.fileObject.findFirst({
          where: { id: input.fileId, deleted_at: null },
          select: { id: true },
        });
        if (file === null) throw new SongNotFoundError('악보 파일을 찾을 수 없습니다.');

        const last = await transaction.renditionScore.findFirst({
          where: { rendition_id: input.renditionId, deleted_at: null },
          orderBy: { sort_order: 'desc' },
          select: { sort_order: true },
        });
        const created = await transaction.renditionScore.create({
          data: {
            rendition_id: input.renditionId,
            file_id: input.fileId,
            key,
            page_count: pageCount,
            sort_order: (last?.sort_order ?? 0) + 1,
          },
          select: { id: true },
        });
        return { scoreId: created.id };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  /** 곡 구조 통째 저장. 순서가 곧 진행 순서라 부분 갱신보다 통째 교체가 어긋나지 않는다. */
  async replaceParts(input: ReplacePartsInput, now: Date): Promise<{ partCount: number }> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.renditionId, 'renditionId');
    const parts = this.normalizeParts(input.parts);

    return this.prisma.$transaction(
      async (transaction) => {
        await this.requireCatalogManager(transaction, input.actorUserId);
        await this.requireActiveRendition(transaction, input.renditionId);

        // 진행표(TrackStep)가 가리키던 Part를 지우면 그 줄이 고아가 된다.
        const referenced = await transaction.trackStep.findFirst({
          where: {
            deleted_at: null,
            part: { rendition_id: input.renditionId, deleted_at: null },
          },
          select: { id: true },
        });
        if (referenced !== null) {
          throw new SongConflictError(
            '이 곡 구조를 쓰는 콘티 진행표가 있어 통째로 바꿀 수 없습니다.',
          );
        }

        await transaction.part.updateMany({
          where: { rendition_id: input.renditionId, deleted_at: null },
          data: { deleted_at: now },
        });
        for (let index = 0; index < parts.length; index += 1) {
          const part = parts[index]!;
          await transaction.part.create({
            data: {
              rendition_id: input.renditionId,
              code: part.code,
              label: part.label,
              note: part.note,
              sort_order: index + 1,
            },
            select: { id: true },
          });
        }
        return { partCount: parts.length };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async archive(input: { actorUserId: bigint; renditionId: bigint }, now: Date): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.renditionId, 'renditionId');

    await this.prisma.$transaction(
      async (transaction) => {
        await this.requireCatalogManager(transaction, input.actorUserId);
        const updated = await transaction.rendition.updateMany({
          where: { id: input.renditionId, deleted_at: null },
          data: { deleted_at: now, is_primary: false },
        });
        if (updated.count === 0) throw new SongNotFoundError('출처본을 찾을 수 없습니다.');
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private async clearPrimary(
    transaction: Prisma.TransactionClient,
    songId: bigint,
    exceptId: bigint | null,
  ): Promise<void> {
    await transaction.rendition.updateMany({
      where: {
        song_id: songId,
        is_primary: true,
        deleted_at: null,
        ...(exceptId === null ? {} : { id: { not: exceptId } }),
      },
      data: { is_primary: false },
    });
  }

  private async requireActiveRendition(
    transaction: Prisma.TransactionClient,
    renditionId: bigint,
  ): Promise<void> {
    const rendition = await transaction.rendition.findFirst({
      where: { id: renditionId, deleted_at: null },
      select: { id: true },
    });
    if (rendition === null) throw new SongNotFoundError('출처본을 찾을 수 없습니다.');
  }

  private async requireCatalogManager(
    transaction: Prisma.TransactionClient,
    actorUserId: bigint,
  ): Promise<void> {
    const [actor, grant] = await Promise.all([
      transaction.user.findFirst({
        where: { id: actorUserId, deleted_at: null },
        select: { id: true },
      }),
      transaction.userPermissionGrant.findFirst({
        where: {
          grantee_user_id: actorUserId,
          permission_code: 'ORG_MANAGE',
          deleted_at: null,
        },
        select: { id: true },
      }),
    ]);
    if (actor === null || grant === null) {
      throw new SongForbiddenError('곡을 관리할 권한이 없습니다.');
    }
  }

  private normalizeParts(
    values: Array<{ code: PartCode; label?: string | null; note?: string | null }>,
  ): Array<{ code: PartCode; label: string | null; note: string | null }> {
    if (!Array.isArray(values)) throw new SongInputError('parts는 배열이어야 합니다.');
    return values.map((part) => {
      if (!Object.values(PartCode).includes(part.code)) {
        throw new SongInputError('지원하지 않는 Part 코드입니다.');
      }
      return {
        code: part.code,
        label: this.normalizeNullable(part.label, LABEL_MAX, 'label'),
        note: this.normalizeNullable(part.note, NOTE_MAX, 'note'),
      };
    });
  }

  private normalizeUrl(value: string | null | undefined): string | null {
    const url = this.normalizeNullable(value, URL_MAX, 'youtube_url');
    if (url === null) return null;
    if (!/^https:\/\//.test(url)) {
      throw new SongInputError('youtube_url은 https로 시작해야 합니다.');
    }
    return url;
  }

  private normalizeDuration(value: number | null | undefined): number | null {
    if (value === undefined || value === null) return null;
    if (!Number.isInteger(value) || value < DURATION_MIN || value > DURATION_MAX) {
      throw new SongInputError(
        `duration_seconds는 ${DURATION_MIN}~${DURATION_MAX} 정수여야 합니다.`,
      );
    }
    return value;
  }

  private normalizePageCount(value: number | null | undefined): number | null {
    if (value === undefined || value === null) return null;
    if (!Number.isInteger(value) || value < 1 || value > 500) {
      throw new SongInputError('page_count는 1~500 정수여야 합니다.');
    }
    return value;
  }

  private normalizeNullable(
    value: string | null | undefined,
    max: number,
    field: string,
  ): string | null {
    if (value === undefined || value === null) return null;
    if (typeof value !== 'string') throw new SongInputError(`${field}는 문자열이어야 합니다.`);
    const trimmed = value.trim();
    if (trimmed.length === 0) return null;
    if (trimmed.length > max) throw new SongInputError(`${field}는 ${max}자 이하여야 합니다.`);
    return trimmed;
  }

  private validateId(value: bigint, field: string): void {
    if (value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new SongInputError(`${field}가 올바르지 않습니다.`);
    }
  }
}
