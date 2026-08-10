import { Injectable } from '@nestjs/common';
import { PracticeAnnotationType, PracticeRenderType } from '@prisma/client';

import { PrismaService } from '@/common/database';
import { canAccessWorshipTeam } from '@/common/worship-access';
import { PermissionGrantService } from '@/identity/auth';
import { PositionLevelService } from '@/identity/positions';

import { isWorshipLeader } from '../teams/worship-leader';
import {
  PracticeForbiddenError,
  PracticeInputError,
  PracticeNotFoundError,
} from './practice.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;

export interface PracticeAnnotationView {
  id: string;
  page_number: number;
  annotation_type: PracticeAnnotationType;
  author_user_id: string;
  author_name: string | null;
  color: string;
  path: unknown;
  x: string | null;
  y: string | null;
  text: string | null;
  created_at: string;
}

export interface PracticeRenderView {
  id: string;
  file_id: string;
  render_type: PracticeRenderType;
  requested_by_user_id: string | null;
  created_at: string;
}

/**
 * 주석 초기 로드와 합성.
 *
 * **주석 생성 HTTP는 없다.** 연습 중에는 소켓 `practice:annotationCreate`가 저장하고
 * 곧바로 방에 중계한다(기술스펙 §11). HTTP는 방에 들어올 때 한 번 훑는 초기 로드와,
 * 나중에 잘못 그은 걸 고치거나 지우는 두 가지만 맡는다.
 *
 * 합성(render)은 주석을 악보 위에 구워 새 파일로 만드는 일이라 요청과 결과가 분리된다.
 * `PracticeRender.file_id`가 NOT NULL이라 행은 파일이 생긴 뒤에만 존재할 수 있고,
 * 요청은 Outbox 작업으로 남긴다.
 */
@Injectable()
export class PracticeAnnotationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
    private readonly positionLevelService: PositionLevelService,
  ) {}

  async listAnnotations(
    actorUserId: bigint,
    practiceItemVersionId: bigint,
  ): Promise<{ items: PracticeAnnotationView[] }> {
    this.validateId(practiceItemVersionId, 'practiceItemVersionId');
    await this.requireAccess(actorUserId, practiceItemVersionId);

    const rows = await this.prisma.practiceAnnotation.findMany({
      where: { practice_item_version_id: practiceItemVersionId, deleted_at: null },
      // 페이지 순서로 준다. 화면이 페이지를 넘길 때마다 다시 부르지 않고 한 번에 받는다.
      orderBy: [{ page_number: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        page_number: true,
        annotation_type: true,
        author_user_id: true,
        color: true,
        path: true,
        x: true,
        y: true,
        text: true,
        created_at: true,
        author: { select: { name: true } },
      },
    });

    return {
      items: rows.map((row) => ({
        id: row.id.toString(),
        page_number: row.page_number,
        annotation_type: row.annotation_type,
        author_user_id: row.author_user_id.toString(),
        author_name: row.author.name,
        color: row.color,
        path: row.path,
        x: row.x === null ? null : row.x.toString(),
        y: row.y === null ? null : row.y.toString(),
        text: row.text,
        created_at: row.created_at.toISOString(),
      })),
    };
  }

  async listRenders(
    actorUserId: bigint,
    practiceItemVersionId: bigint,
  ): Promise<{ items: PracticeRenderView[] }> {
    this.validateId(practiceItemVersionId, 'practiceItemVersionId');
    await this.requireAccess(actorUserId, practiceItemVersionId);

    const rows = await this.prisma.practiceRender.findMany({
      where: { practice_item_version_id: practiceItemVersionId, deleted_at: null },
      orderBy: [{ id: 'desc' }],
      select: {
        id: true,
        file_id: true,
        render_type: true,
        requested_by_user_id: true,
        created_at: true,
      },
    });

    return {
      items: rows.map((row) => ({
        id: row.id.toString(),
        file_id: row.file_id.toString(),
        render_type: row.render_type,
        requested_by_user_id:
          row.requested_by_user_id === null ? null : row.requested_by_user_id.toString(),
        created_at: row.created_at.toISOString(),
      })),
    };
  }

  /**
   * 중간 합성 요청.
   *
   * 응답은 `PracticeRender` 행이 아니라 "접수했다"다. 합성은 이미지 작업이라 요청
   * 트랜잭션 안에서 끝낼 수 없고, 파일이 생겨야 행을 만들 수 있다.
   */
  async requestRender(
    input: { actorUserId: bigint; practiceItemVersionId: bigint },
    now: Date,
  ): Promise<{ accepted: true; render_type: PracticeRenderType }> {
    this.validateId(input.practiceItemVersionId, 'practiceItemVersionId');
    await this.requireAccess(input.actorUserId, input.practiceItemVersionId);

    await this.prisma.outboxEvent.create({
      data: {
        aggregate_type: 'PRACTICE_ITEM_VERSION',
        aggregate_id: input.practiceItemVersionId,
        event_type: 'practice.render.requested',
        payload: {
          practiceItemVersionId: input.practiceItemVersionId.toString(),
          renderType: PracticeRenderType.INTERMEDIATE,
          requestedByUserId: input.actorUserId.toString(),
          occurredAt: now.toISOString(),
        },
      },
    });

    return { accepted: true, render_type: PracticeRenderType.INTERMEDIATE };
  }

  /**
   * 저장된 메모 수정. 작성자 본인 또는 인도자만 고칠 수 있다.
   *
   * STROKE는 선이라 텍스트를 고칠 대상이 없다. NOTE만 받는다.
   */
  async updateNote(
    input: { actorUserId: bigint; annotationId: bigint; text: string },
    now: Date,
  ): Promise<{ id: string; text: string }> {
    this.validateId(input.annotationId, 'annotationId');
    const text = input.text.trim();
    if (text === '') throw new PracticeInputError('메모 내용이 비어 있습니다.');

    const annotation = await this.loadAnnotation(input.annotationId);
    if (annotation.annotationType !== PracticeAnnotationType.NOTE) {
      throw new PracticeInputError('선 주석에는 고칠 내용이 없습니다.');
    }
    await this.requireAuthor(input.actorUserId, annotation);

    // `updateMany`로 `deleted_at: null`을 조건에 남긴다. 그 사이 지워졌다면 되살리지 않는다.
    const result = await this.prisma.practiceAnnotation.updateMany({
      where: { id: input.annotationId, deleted_at: null },
      data: { text, updated_at: now },
    });
    if (result.count === 0) throw new PracticeNotFoundError('주석을 찾을 수 없습니다.');

    return { id: input.annotationId.toString(), text };
  }

  async remove(
    input: { actorUserId: bigint; annotationId: bigint },
    now: Date,
  ): Promise<void> {
    this.validateId(input.annotationId, 'annotationId');
    const annotation = await this.loadAnnotation(input.annotationId);
    await this.requireAuthor(input.actorUserId, annotation);

    await this.prisma.practiceAnnotation.updateMany({
      where: { id: input.annotationId, deleted_at: null },
      data: { deleted_at: now },
    });
  }

  private async loadAnnotation(annotationId: bigint): Promise<{
    authorUserId: bigint;
    worshipTeamId: bigint;
    annotationType: PracticeAnnotationType;
  }> {
    const row = await this.prisma.practiceAnnotation.findFirst({
      where: { id: annotationId, deleted_at: null },
      select: {
        author_user_id: true,
        annotation_type: true,
        practiceItemVersion: {
          select: {
            practiceRoomItem: {
              select: {
                practiceRoom: { select: { setList: { select: { worship_team_id: true } } } },
              },
            },
          },
        },
      },
    });
    if (row === null) throw new PracticeNotFoundError('주석을 찾을 수 없습니다.');

    return {
      authorUserId: row.author_user_id,
      annotationType: row.annotation_type,
      worshipTeamId:
        row.practiceItemVersion.practiceRoomItem.practiceRoom.setList.worship_team_id,
    };
  }

  /** 남의 메모를 지울 수 있는 건 인도자뿐이다. 연습 정리는 인도자 몫이기 때문이다. */
  private async requireAuthor(
    actorUserId: bigint,
    annotation: { authorUserId: bigint; worshipTeamId: bigint },
  ): Promise<void> {
    if (annotation.authorUserId === actorUserId) return;
    const leader = await isWorshipLeader({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      userId: actorUserId,
      worshipTeamId: annotation.worshipTeamId,
    });
    if (!leader) throw new PracticeForbiddenError('이 주석을 다룰 권한이 없습니다.');
  }

  private async requireAccess(actorUserId: bigint, practiceItemVersionId: bigint): Promise<void> {
    const version = await this.prisma.practiceItemVersion.findFirst({
      where: { id: practiceItemVersionId, deleted_at: null },
      select: {
        practiceRoomItem: {
          select: { practiceRoom: { select: { setList: { select: { worship_team_id: true } } } } },
        },
      },
    });
    if (version === null) throw new PracticeNotFoundError('곡 버전을 찾을 수 없습니다.');

    const allowed = await canAccessWorshipTeam({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      positionLevelService: this.positionLevelService,
      userId: actorUserId,
      worshipTeamId: version.practiceRoomItem.practiceRoom.setList.worship_team_id,
    });
    if (!allowed) throw new PracticeForbiddenError('연습방 참가 권한이 없습니다.');
  }

  private validateId(value: bigint, field: string): void {
    if (value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new PracticeInputError(`${field}가 올바르지 않습니다.`);
    }
  }
}
