import { Injectable } from '@nestjs/common';
import { Prisma, type Prisma as PrismaTypes } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  WorshipConflictError,
  WorshipInputError,
  WorshipNotFoundError,
  normalizeNullableText,
  normalizeRequiredText,
  requireAnyOrganizationManageGrant,
  validateWorshipId,
  validateWorshipNow,
} from '../shared';

const MAX_TITLE_LENGTH = 200;
const MAX_ARTIST_LENGTH = 150;
const MAX_DEFAULT_KEY_LENGTH = 20;
const MAX_TAG_LENGTH = 50;

export interface CreateSongInput {
  actorUserId: bigint;
  title: string;
  artist?: string | null;
  defaultKey?: string | null;
  tags?: readonly string[] | null;
  note?: string | null;
}

export interface UpdateSongInput {
  actorUserId: bigint;
  songId: bigint;
  title?: string;
  artist?: string | null;
  defaultKey?: string | null;
  tags?: readonly string[] | null;
  note?: string | null;
}

export interface SongIdentityInput {
  actorUserId: bigint;
  songId: bigint;
}

export interface SongRecord {
  id: bigint;
  title: string;
  artist: string | null;
  defaultKey: string | null;
  tags: string[] | null;
  note: string | null;
  deletedAt: Date | null;
}

interface StoredSong {
  id: bigint;
  title: string;
  artist: string | null;
  default_key: string | null;
  tags: PrismaTypes.JsonValue | null;
  note: string | null;
  deleted_at: Date | null;
}

const SONG_SELECTION = {
  id: true,
  title: true,
  artist: true,
  default_key: true,
  tags: true,
  note: true,
  deleted_at: true,
} as const;

/**
 * 찬양팀 콘티가 고르는 곡 목록.
 *
 * 특정 조직 소유가 아니라 교회 공용 카탈로그다. 조직 관리 권한을 가진 사람이면
 * scope와 무관하게 등록·수정할 수 있다.
 */
@Injectable()
export class SongService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateSongInput): Promise<SongRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    const title = normalizeRequiredText(input.title, 'title', MAX_TITLE_LENGTH);
    const artist = normalizeNullableText(input.artist ?? null, 'artist', MAX_ARTIST_LENGTH);
    const defaultKey = normalizeNullableText(
      input.defaultKey ?? null,
      'defaultKey',
      MAX_DEFAULT_KEY_LENGTH,
    );
    const note = normalizeNullableText(input.note ?? null, 'note');
    const tags = this.normalizeTags(input.tags ?? null);

    return this.prisma.$transaction(async (transaction) => {
      await requireAnyOrganizationManageGrant(transaction, input.actorUserId);
      const created = await transaction.song.create({
        data: {
          title,
          artist,
          default_key: defaultKey,
          tags: tags === null ? Prisma.DbNull : tags,
          note,
        },
        select: SONG_SELECTION,
      });
      return this.toRecord(created);
    });
  }

  async update(input: UpdateSongInput): Promise<SongRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.songId, 'songId');
    const title =
      input.title === undefined
        ? undefined
        : normalizeRequiredText(input.title, 'title', MAX_TITLE_LENGTH);
    const artist =
      input.artist === undefined
        ? undefined
        : normalizeNullableText(input.artist, 'artist', MAX_ARTIST_LENGTH);
    const defaultKey =
      input.defaultKey === undefined
        ? undefined
        : normalizeNullableText(input.defaultKey, 'defaultKey', MAX_DEFAULT_KEY_LENGTH);
    const note = input.note === undefined ? undefined : normalizeNullableText(input.note, 'note');
    const tags = input.tags === undefined ? undefined : this.normalizeTags(input.tags);
    if (
      title === undefined &&
      artist === undefined &&
      defaultKey === undefined &&
      note === undefined &&
      tags === undefined
    ) {
      throw new WorshipInputError('수정할 내용이 없습니다.');
    }

    return this.prisma.$transaction(async (transaction) => {
      const song = await this.requireSong(transaction, input.songId, true);
      await requireAnyOrganizationManageGrant(transaction, input.actorUserId);
      const updated = await transaction.song.update({
        where: { id: song.id },
        data: {
          ...(title === undefined ? {} : { title }),
          ...(artist === undefined ? {} : { artist }),
          ...(defaultKey === undefined ? {} : { default_key: defaultKey }),
          ...(note === undefined ? {} : { note }),
          ...(tags === undefined ? {} : { tags: tags === null ? Prisma.DbNull : tags }),
        },
        select: SONG_SELECTION,
      });
      return this.toRecord(updated);
    });
  }

  async archive(input: SongIdentityInput, now = new Date()): Promise<SongRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.songId, 'songId');
    validateWorshipNow(now);

    return this.prisma.$transaction(async (transaction) => {
      const song = await this.requireSong(transaction, input.songId, true);
      await requireAnyOrganizationManageGrant(transaction, input.actorUserId);
      // 이미 콘티에 들어간 곡은 그대로 둔다. 소프트 삭제라 FK가 깨지지 않는다.
      const archived = await transaction.song.updateMany({
        where: { id: song.id, deleted_at: null },
        data: { deleted_at: now },
      });
      if (archived.count !== 1) {
        throw new WorshipConflictError('곡이 이미 보관됐습니다.');
      }
      return { ...this.toRecord(song), deletedAt: now };
    });
  }

  async restore(input: SongIdentityInput): Promise<SongRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.songId, 'songId');

    return this.prisma.$transaction(async (transaction) => {
      const song = await this.requireSong(transaction, input.songId, false);
      await requireAnyOrganizationManageGrant(transaction, input.actorUserId);
      const restored = await transaction.song.updateMany({
        where: { id: song.id, deleted_at: { not: null } },
        data: { deleted_at: null },
      });
      if (restored.count !== 1) {
        throw new WorshipConflictError('곡이 이미 활성입니다.');
      }
      return { ...this.toRecord(song), deletedAt: null };
    });
  }

  private async requireSong(
    transaction: PrismaTypes.TransactionClient,
    songId: bigint,
    active: boolean,
  ): Promise<StoredSong> {
    const song = await transaction.song.findFirst({
      where: { id: songId, deleted_at: active ? null : { not: null } },
      select: SONG_SELECTION,
    });
    if (song === null) {
      throw new WorshipNotFoundError(
        active ? '활성 곡을 찾을 수 없습니다.' : '보관된 곡을 찾을 수 없습니다.',
      );
    }
    return song;
  }

  /**
   * 태그를 문자열 배열로 고정한다.
   *
   * 스키마는 `Json?`이라 무엇이든 담기지만 형식을 정하지 않으면 조회·필터를 만들 수 없다.
   * 공백을 정리하고 중복을 없앤 뒤 빈 배열은 null로 떨어뜨린다.
   */
  private normalizeTags(tags: readonly string[] | null): string[] | null {
    if (tags === null) return null;
    if (!Array.isArray(tags)) {
      throw new WorshipInputError('tags는 문자열 배열이거나 null이어야 합니다.');
    }
    const normalized: string[] = [];
    for (const tag of tags) {
      if (typeof tag !== 'string') {
        throw new WorshipInputError('tags의 각 항목은 문자열이어야 합니다.');
      }
      const trimmed = tag.trim();
      if (trimmed.length === 0 || Array.from(trimmed).length > MAX_TAG_LENGTH) {
        throw new WorshipInputError(`tags의 각 항목은 1~${MAX_TAG_LENGTH}자여야 합니다.`);
      }
      if (!normalized.includes(trimmed)) normalized.push(trimmed);
    }
    return normalized.length === 0 ? null : normalized;
  }

  private toRecord(song: StoredSong): SongRecord {
    return {
      id: song.id,
      title: song.title,
      artist: song.artist,
      defaultKey: song.default_key,
      tags: Array.isArray(song.tags) ? (song.tags as string[]) : null,
      note: song.note,
      deletedAt: song.deleted_at,
    };
  }
}
