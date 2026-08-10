import { Injectable } from '@nestjs/common';
import { Prisma, TagKind } from '@prisma/client';

import { PrismaService } from '@/common/database';

import { SongConflictError, SongForbiddenError, SongInputError, SongNotFoundError } from './song.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const TITLE_MAX = 200;
const TAG_NAME_MAX = 60;

export interface CreateSongInput {
  actorUserId: bigint;
  primaryTitle: string;
  note?: string | null;
  /** 같은 곡의 다른 제목. "약할 때 강함되시네" ↔ "주 나의 모든 것" */
  aliases?: string[];
}

export interface UpdateSongInput {
  actorUserId: bigint;
  songId: bigint;
  primaryTitle?: string;
  note?: string | null;
}

export interface ReplaceSongTagsInput {
  actorUserId: bigint;
  songId: bigint;
  tags: Array<{ name: string; kind: TagKind }>;
}

/**
 * `Song`은 교회 공용 곡 카탈로그다. 제목과 태그만 소유한다.
 *
 * **아티스트·키·악보·유튜브·러닝타임은 `Rendition`이 소유한다**(§4.5).
 * 같은 곡을 여러 아티스트가 리메이크하고 출처마다 코드 키가 다르기 때문이다.
 *
 * 쓰기는 `ORG_MANAGE` grant만 있으면 scope와 무관하다. 특정 조직 소유가 아니다.
 */
@Injectable()
export class SongService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateSongInput): Promise<{ songId: bigint }> {
    this.validateId(input.actorUserId, 'actorUserId');
    const primaryTitle = this.normalizeTitle(input.primaryTitle, 'primary_title');
    const note = this.normalizeNullableText(input.note);
    const aliases = this.normalizeAliases(input.aliases, primaryTitle);

    return this.prisma.$transaction(
      async (transaction) => {
        await this.requireCatalogManager(transaction, input.actorUserId);

        const created = await transaction.song.create({
          data: { primary_title: primaryTitle, note: note ?? null },
          select: { id: true },
        });
        for (let index = 0; index < aliases.length; index += 1) {
          await transaction.songAlias.create({
            data: { song_id: created.id, title: aliases[index]!, sort_order: index + 1 },
            select: { id: true },
          });
        }
        return { songId: created.id };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async update(input: UpdateSongInput): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.songId, 'songId');
    const primaryTitle =
      input.primaryTitle === undefined
        ? undefined
        : this.normalizeTitle(input.primaryTitle, 'primary_title');
    const note = this.normalizeNullableText(input.note);
    if (primaryTitle === undefined && note === undefined) {
      throw new SongInputError('수정할 필드가 없습니다.');
    }

    await this.prisma.$transaction(
      async (transaction) => {
        await this.requireCatalogManager(transaction, input.actorUserId);
        await this.requireActiveSong(transaction, input.songId);

        if (primaryTitle !== undefined) {
          // 대표 제목이 자기 별칭과 같아지면 검색 결과에 같은 줄이 두 번 걸린다.
          const clash = await transaction.songAlias.findFirst({
            where: { song_id: input.songId, title: primaryTitle, deleted_at: null },
            select: { id: true },
          });
          if (clash !== null) {
            throw new SongConflictError('대표 제목이 별칭과 같습니다.');
          }
        }

        await transaction.song.updateMany({
          where: { id: input.songId, deleted_at: null },
          data: {
            ...(primaryTitle === undefined ? {} : { primary_title: primaryTitle }),
            ...(note === undefined ? {} : { note }),
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async addAlias(input: {
    actorUserId: bigint;
    songId: bigint;
    title: string;
  }): Promise<{ aliasId: bigint }> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.songId, 'songId');
    const title = this.normalizeTitle(input.title, 'title');

    return this.prisma.$transaction(
      async (transaction) => {
        await this.requireCatalogManager(transaction, input.actorUserId);
        const song = await this.requireActiveSong(transaction, input.songId);
        if (song.primary_title === title) {
          throw new SongConflictError('대표 제목과 같은 별칭은 넣지 않습니다.');
        }
        const duplicate = await transaction.songAlias.findFirst({
          where: { song_id: input.songId, title, deleted_at: null },
          select: { id: true },
        });
        if (duplicate !== null) throw new SongConflictError('이미 있는 별칭입니다.');

        const last = await transaction.songAlias.findFirst({
          where: { song_id: input.songId, deleted_at: null },
          orderBy: { sort_order: 'desc' },
          select: { sort_order: true },
        });
        const created = await transaction.songAlias.create({
          data: { song_id: input.songId, title, sort_order: (last?.sort_order ?? 0) + 1 },
          select: { id: true },
        });
        return { aliasId: created.id };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async removeAlias(
    input: { actorUserId: bigint; songId: bigint; aliasId: bigint },
    now: Date,
  ): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.songId, 'songId');
    this.validateId(input.aliasId, 'aliasId');

    await this.prisma.$transaction(
      async (transaction) => {
        await this.requireCatalogManager(transaction, input.actorUserId);
        const updated = await transaction.songAlias.updateMany({
          where: { id: input.aliasId, song_id: input.songId, deleted_at: null },
          data: { deleted_at: now },
        });
        if (updated.count === 0) throw new SongNotFoundError('별칭을 찾을 수 없습니다.');
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  /**
   * 태그 통째 교체. `Tag`는 전역 사전이라 없으면 만들고 있으면 재사용한다.
   * 구 `Song.tags` JSON을 폐기했으므로 다중 태그 AND 조회가 가능해졌다.
   */
  async replaceTags(input: ReplaceSongTagsInput, now: Date): Promise<{ tagCount: number }> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.songId, 'songId');
    const tags = this.normalizeTags(input.tags);

    return this.prisma.$transaction(
      async (transaction) => {
        await this.requireCatalogManager(transaction, input.actorUserId);
        await this.requireActiveSong(transaction, input.songId);

        await transaction.songTag.updateMany({
          where: { song_id: input.songId, deleted_at: null },
          data: { deleted_at: now },
        });

        for (const tag of tags) {
          let existing = await transaction.tag.findFirst({
            where: { name: tag.name, kind: tag.kind, deleted_at: null },
            select: { id: true },
          });
          existing ??= await transaction.tag.create({
            data: { name: tag.name, kind: tag.kind },
            select: { id: true },
          });
          await transaction.songTag.create({
            data: { song_id: input.songId, tag_id: existing.id },
            select: { id: true },
          });
        }
        return { tagCount: tags.length };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async archive(input: { actorUserId: bigint; songId: bigint }, now: Date): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.songId, 'songId');

    await this.prisma.$transaction(
      async (transaction) => {
        await this.requireCatalogManager(transaction, input.actorUserId);
        // 보관은 이미 참조 중인 콘티를 건드리지 않는다. 소프트 삭제라 참조가 깨지지 않는다.
        const updated = await transaction.song.updateMany({
          where: { id: input.songId, deleted_at: null },
          data: { deleted_at: now },
        });
        if (updated.count === 0) throw new SongNotFoundError('곡을 찾을 수 없습니다.');
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async restore(input: { actorUserId: bigint; songId: bigint }): Promise<void> {
    this.validateId(input.actorUserId, 'actorUserId');
    this.validateId(input.songId, 'songId');

    await this.prisma.$transaction(
      async (transaction) => {
        await this.requireCatalogManager(transaction, input.actorUserId);
        const updated = await transaction.song.updateMany({
          where: { id: input.songId, deleted_at: { not: null } },
          data: { deleted_at: null },
        });
        if (updated.count === 0) throw new SongNotFoundError('복원할 곡을 찾을 수 없습니다.');
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  /**
   * 곡은 특정 조직 소유가 아니다. scope와 무관하게 활성  grant가 하나라도 있으면 된다.
   * 폐기 전 와 같은 판정이다.
   */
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

  private async requireActiveSong(
    transaction: Prisma.TransactionClient,
    songId: bigint,
  ): Promise<{ primary_title: string }> {
    const song = await transaction.song.findFirst({
      where: { id: songId, deleted_at: null },
      select: { primary_title: true },
    });
    if (song === null) throw new SongNotFoundError('곡을 찾을 수 없습니다.');
    return song;
  }

  private normalizeAliases(values: string[] | undefined, primaryTitle: string): string[] {
    if (values === undefined) return [];
    if (!Array.isArray(values)) throw new SongInputError('aliases는 배열이어야 합니다.');

    const seen = new Set<string>();
    const result: string[] = [];
    for (const value of values) {
      const title = this.normalizeTitle(value, 'alias');
      if (title === primaryTitle) {
        throw new SongInputError('대표 제목과 같은 별칭은 넣지 않습니다.');
      }
      if (seen.has(title)) throw new SongInputError(`별칭 "${title}"가 중복됐습니다.`);
      seen.add(title);
      result.push(title);
    }
    return result;
  }

  private normalizeTags(
    values: Array<{ name: string; kind: TagKind }>,
  ): Array<{ name: string; kind: TagKind }> {
    if (!Array.isArray(values)) throw new SongInputError('tags는 배열이어야 합니다.');

    const seen = new Set<string>();
    return values.map((tag) => {
      if (typeof tag?.name !== 'string') {
        throw new SongInputError('태그 이름은 문자열이어야 합니다.');
      }
      const name = tag.name.trim();
      if (name.length === 0 || name.length > TAG_NAME_MAX) {
        throw new SongInputError(`태그 이름은 1~${TAG_NAME_MAX}자여야 합니다.`);
      }
      if (!Object.values(TagKind).includes(tag.kind)) {
        throw new SongInputError('지원하지 않는 태그 종류입니다.');
      }
      const key = `${tag.kind}:${name}`;
      if (seen.has(key)) throw new SongInputError(`태그 "${name}"가 중복됐습니다.`);
      seen.add(key);
      return { name, kind: tag.kind };
    });
  }

  private normalizeTitle(value: unknown, field: string): string {
    if (typeof value !== 'string') throw new SongInputError(`${field}는 문자열이어야 합니다.`);
    const trimmed = value.trim();
    if (trimmed.length === 0 || trimmed.length > TITLE_MAX) {
      throw new SongInputError(`${field}는 1~${TITLE_MAX}자여야 합니다.`);
    }
    return trimmed;
  }

  private normalizeNullableText(value: string | null | undefined): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== 'string') throw new SongInputError('note는 문자열이어야 합니다.');
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  }

  private validateId(value: bigint, field: string): void {
    if (value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new SongInputError(`${field}가 올바르지 않습니다.`);
    }
  }
}
