import { Injectable } from '@nestjs/common';
import { PracticeAnnotationType, Prisma } from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  WorshipConflictError,
  WorshipInputError,
  WorshipNotFoundError,
  normalizeRequiredText,
  requireOrganizationManageGrant,
  validateWorshipId,
  validateWorshipNow,
} from '../shared';
import {
  requireOpenPracticeRoom,
  requirePracticeRoomParticipant,
  type PracticeRoomOwner,
} from './practice-room-access';
import { PracticeInvariantError } from './practice.errors';

const MAX_COLOR_LENGTH = 30;
const COORDINATE_SCALE = 4;

/** STROKE는 궤적만, NOTE는 좌표와 글만 가진다. 섞인 조합은 만들 수 없다. */
export type PracticeAnnotationShape =
  | { annotationType: typeof PracticeAnnotationType.STROKE; path: Prisma.InputJsonValue }
  | { annotationType: typeof PracticeAnnotationType.NOTE; x: number; y: number; text: string };

export interface CreatePracticeAnnotationInput {
  actorUserId: bigint;
  practiceItemVersionId: bigint;
  pageNumber: number;
  color: string;
  shape: PracticeAnnotationShape;
}

export interface UpdatePracticeAnnotationInput {
  actorUserId: bigint;
  annotationId: bigint;
  pageNumber?: number;
  color?: string;
  /** 같은 타입 안에서만 바꾼다. 타입을 바꾸려면 지우고 다시 그린다. */
  shape?: PracticeAnnotationShape;
}

export interface PracticeAnnotationIdentityInput {
  actorUserId: bigint;
  annotationId: bigint;
}

export interface PracticeAnnotationRecord {
  id: bigint;
  practiceItemVersionId: bigint;
  pageNumber: number;
  annotationType: PracticeAnnotationType;
  authorUserId: bigint;
  color: string;
  deletedAt: Date | null;
}

interface StoredAnnotation {
  id: bigint;
  practice_item_version_id: bigint;
  page_number: number;
  annotation_type: PracticeAnnotationType;
  author_user_id: bigint;
  color: string;
  deleted_at: Date | null;
}

const ANNOTATION_SELECTION = {
  id: true,
  practice_item_version_id: true,
  page_number: true,
  annotation_type: true,
  author_user_id: true,
  color: true,
  deleted_at: true,
} as const;

/**
 * 연습방 악보 주석.
 *
 * 주석은 곡의 현재 버전에 붙는다. 버전이 바뀌면 따라오지 않는다.
 * 데이터모델 §8.4가 파일이나 원본 콘티 곡에 FK를 두지 않도록 정했기 때문이다.
 */
@Injectable()
export class PracticeAnnotationService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreatePracticeAnnotationInput): Promise<PracticeAnnotationRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.practiceItemVersionId, 'practiceItemVersionId');
    const pageNumber = this.validatePageNumber(input.pageNumber);
    const color = normalizeRequiredText(input.color, 'color', MAX_COLOR_LENGTH);
    const shape = this.normalizeShape(input.shape);

    return this.prisma.$transaction(async (transaction) => {
      const version = await this.requireAnnotatableVersion(
        transaction,
        input.practiceItemVersionId,
      );
      const owner = await requirePracticeRoomParticipant(
        transaction,
        input.actorUserId,
        version.roomId,
      );
      requireOpenPracticeRoom(owner);

      const created = await transaction.practiceAnnotation.create({
        data: {
          practice_item_version_id: version.versionId,
          page_number: pageNumber,
          author_user_id: input.actorUserId,
          color,
          ...shape,
        },
        select: ANNOTATION_SELECTION,
      });
      return this.toRecord(created);
    });
  }

  async update(input: UpdatePracticeAnnotationInput): Promise<PracticeAnnotationRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.annotationId, 'annotationId');
    const pageNumber =
      input.pageNumber === undefined ? undefined : this.validatePageNumber(input.pageNumber);
    const color =
      input.color === undefined
        ? undefined
        : normalizeRequiredText(input.color, 'color', MAX_COLOR_LENGTH);
    const shape = input.shape === undefined ? undefined : this.normalizeShape(input.shape);
    if (pageNumber === undefined && color === undefined && shape === undefined) {
      throw new WorshipInputError('수정할 내용이 없습니다.');
    }

    return this.prisma.$transaction(async (transaction) => {
      const annotation = await this.requireAnnotation(transaction, input.annotationId, true);
      if (
        input.shape !== undefined &&
        input.shape.annotationType !== annotation.annotation_type
      ) {
        throw new PracticeInvariantError(
          '주석 타입은 바꿀 수 없습니다. 지우고 다시 그려야 합니다.',
        );
      }
      const version = await this.requireAnnotatableVersion(
        transaction,
        annotation.practice_item_version_id,
      );
      const owner = await requirePracticeRoomParticipant(
        transaction,
        input.actorUserId,
        version.roomId,
      );
      requireOpenPracticeRoom(owner);
      await this.requireAuthorOrManager(transaction, input.actorUserId, annotation, owner);

      const updated = await transaction.practiceAnnotation.update({
        where: { id: annotation.id },
        data: {
          ...(pageNumber === undefined ? {} : { page_number: pageNumber }),
          ...(color === undefined ? {} : { color }),
          ...(shape === undefined ? {} : shape),
        },
        select: ANNOTATION_SELECTION,
      });
      return this.toRecord(updated);
    });
  }

  async remove(
    input: PracticeAnnotationIdentityInput,
    now = new Date(),
  ): Promise<PracticeAnnotationRecord> {
    validateWorshipId(input.actorUserId, 'actorUserId');
    validateWorshipId(input.annotationId, 'annotationId');
    validateWorshipNow(now);

    return this.prisma.$transaction(async (transaction) => {
      const annotation = await this.requireAnnotation(transaction, input.annotationId, true);
      const version = await this.requireAnnotatableVersion(
        transaction,
        annotation.practice_item_version_id,
      );
      const owner = await requirePracticeRoomParticipant(
        transaction,
        input.actorUserId,
        version.roomId,
      );
      requireOpenPracticeRoom(owner);
      await this.requireAuthorOrManager(transaction, input.actorUserId, annotation, owner);

      const removed = await transaction.practiceAnnotation.updateMany({
        where: { id: annotation.id, deleted_at: null },
        data: { deleted_at: now },
      });
      if (removed.count !== 1) {
        throw new WorshipConflictError('주석이 이미 지워졌습니다.');
      }
      return { ...this.toRecord(annotation), deletedAt: now };
    });
  }

  /**
   * 주석을 붙일 수 있는 버전인지 본다.
   *
   * 곡의 현재 버전이어야 하고 악보 파일이 있어야 한다. 지난 버전에 그리면
   * 아무도 보지 않는 그림이 되고, 악보가 없으면 그릴 바탕이 없다.
   */
  private async requireAnnotatableVersion(
    transaction: Prisma.TransactionClient,
    practiceItemVersionId: bigint,
  ): Promise<{ versionId: bigint; roomId: bigint }> {
    const version = await transaction.practiceItemVersion.findFirst({
      where: { id: practiceItemVersionId, deleted_at: null },
      select: {
        id: true,
        source_file_id: true,
        practiceRoomItem: {
          select: { id: true, practice_room_id: true, current_version_id: true, deleted_at: true },
        },
      },
    });
    if (version === null || version.practiceRoomItem.deleted_at !== null) {
      throw new WorshipNotFoundError('활성 연습방 곡 버전을 찾을 수 없습니다.');
    }
    if (version.source_file_id === null) {
      throw new PracticeInvariantError('악보가 없는 곡에는 주석을 남길 수 없습니다.');
    }
    if (version.practiceRoomItem.current_version_id !== version.id) {
      throw new WorshipConflictError('현재 버전이 아닙니다. 최신 버전을 다시 확인하세요.');
    }
    return { versionId: version.id, roomId: version.practiceRoomItem.practice_room_id };
  }

  private async requireAnnotation(
    transaction: Prisma.TransactionClient,
    annotationId: bigint,
    active: boolean,
  ): Promise<StoredAnnotation> {
    const annotation = await transaction.practiceAnnotation.findFirst({
      where: { id: annotationId, deleted_at: active ? null : { not: null } },
      select: ANNOTATION_SELECTION,
    });
    if (annotation === null) {
      throw new WorshipNotFoundError('활성 주석을 찾을 수 없습니다.');
    }
    return annotation;
  }

  /** 자기 주석은 그냥, 남의 주석은 관리 권한이 있어야 손댈 수 있다. */
  private async requireAuthorOrManager(
    transaction: Prisma.TransactionClient,
    actorUserId: bigint,
    annotation: StoredAnnotation,
    owner: PracticeRoomOwner,
  ): Promise<void> {
    if (annotation.author_user_id === actorUserId) return;
    await requireOrganizationManageGrant(
      transaction,
      actorUserId,
      owner.scopeType,
      owner.organizationId,
    );
  }

  /** DB에 CHECK가 없어 타입별 조합을 앱이 유일하게 막는다. */
  private normalizeShape(shape: PracticeAnnotationShape) {
    if (shape.annotationType === PracticeAnnotationType.STROKE) {
      if (shape.path === undefined || shape.path === null) {
        throw new PracticeInvariantError('STROKE 주석은 path가 필요합니다.');
      }
      return {
        annotation_type: PracticeAnnotationType.STROKE,
        path: shape.path,
        x: null,
        y: null,
        text: null,
      };
    }
    if (shape.annotationType === PracticeAnnotationType.NOTE) {
      const text = this.normalizeAnnotationText(shape.text);
      return {
        annotation_type: PracticeAnnotationType.NOTE,
        path: Prisma.DbNull,
        x: this.validateCoordinate(shape.x, 'x'),
        y: this.validateCoordinate(shape.y, 'y'),
        text,
      };
    }
    throw new PracticeInvariantError('annotation_type은 STROKE 또는 NOTE여야 합니다.');
  }

  /** TEXT 컬럼이라 상한을 두지 않는다. 빈 메모만 막는다. */
  private normalizeAnnotationText(text: string): string {
    if (typeof text !== 'string') {
      throw new WorshipInputError('text는 문자열이어야 합니다.');
    }
    const normalized = text.trim();
    if (normalized.length === 0) {
      throw new WorshipInputError('NOTE 주석은 내용이 필요합니다.');
    }
    return normalized;
  }

  private validatePageNumber(pageNumber: number): number {
    if (!Number.isInteger(pageNumber) || pageNumber < 1) {
      throw new WorshipInputError('pageNumber는 1 이상 정수여야 합니다.');
    }
    return pageNumber;
  }

  private validateCoordinate(value: number, field: string): Prisma.Decimal {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new WorshipInputError(`${field}는 유한한 수여야 합니다.`);
    }
    // DECIMAL(10,4)라 넷째 자리까지만 남는다. 반올림을 DB에 맡기지 않는다.
    return new Prisma.Decimal(value.toFixed(COORDINATE_SCALE));
  }

  private toRecord(annotation: StoredAnnotation): PracticeAnnotationRecord {
    return {
      id: annotation.id,
      practiceItemVersionId: annotation.practice_item_version_id,
      pageNumber: annotation.page_number,
      annotationType: annotation.annotation_type,
      authorUserId: annotation.author_user_id,
      color: annotation.color,
      deletedAt: annotation.deleted_at,
    };
  }
}
