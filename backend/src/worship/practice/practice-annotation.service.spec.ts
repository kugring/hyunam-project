import { Prisma } from '@prisma/client';

import type { PrismaService } from '@/common/database';
import type { PermissionGrantService } from '@/identity/auth';
import type { PositionLevelService } from '@/identity/positions';

import { PracticeAnnotationService } from './practice-annotation.service';
import {
  PracticeForbiddenError,
  PracticeInputError,
  PracticeNotFoundError,
} from './practice.errors';

const NOW = new Date('2026-08-08T00:00:00.000Z');

const TEAM_CHAIN = {
  practiceRoomItem: { practiceRoom: { setList: { worship_team_id: 31n } } },
};

function harness(options: {
  member?: boolean;
  leader?: boolean;
  annotation?: {
    author_user_id: bigint;
    annotation_type: 'STROKE' | 'NOTE';
  } | null;
} = {}) {
  const prisma = {
    practiceItemVersion: { findFirst: jest.fn().mockResolvedValue(TEAM_CHAIN) },
    practiceAnnotation: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(
        options.annotation === null
          ? null
          : {
              author_user_id: options.annotation?.author_user_id ?? 1n,
              annotation_type: options.annotation?.annotation_type ?? 'NOTE',
              practiceItemVersion: TEAM_CHAIN,
            },
      ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    practiceRender: { findMany: jest.fn().mockResolvedValue([]) },
    outboxEvent: { create: jest.fn().mockResolvedValue({ id: 1n }) },
    worshipTeam: { findFirst: jest.fn().mockResolvedValue({ id: 31n }) },
    // canAccessWorshipTeam(구성원)과 isWorshipLeader(인도자)가 같은 표를 본다
    worshipTeamMember: {
      findFirst: jest
        .fn()
        .mockImplementation((args: { where: { is_leader?: boolean } }) => {
          if (args.where.is_leader === true) {
            return Promise.resolve(options.leader === true ? { id: 1n } : null);
          }
          return Promise.resolve(options.member === false ? null : { id: 1n });
        }),
    },
  } as unknown as PrismaService;

  const grants = {
    hasGrant: jest.fn().mockResolvedValue(false),
    hasOrganizationManagementGrant: jest.fn().mockResolvedValue(false),
  } as unknown as PermissionGrantService;
  const levels = {
    currentPosition: jest.fn().mockResolvedValue(null),
  } as unknown as PositionLevelService;

  return { prisma, service: new PracticeAnnotationService(prisma, grants, levels) };
}

describe('PracticeAnnotationService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('주석은 페이지 순서로 준다 — 화면이 페이지마다 다시 부르지 않는다', async () => {
    const { prisma, service } = harness();
    (prisma.practiceAnnotation.findMany as jest.Mock).mockResolvedValue([
      {
        id: 501n,
        page_number: 1,
        annotation_type: 'STROKE',
        author_user_id: 41n,
        color: 'var(--worship-pen-red)',
        path: [{ x: 0.1, y: 0.2 }],
        x: null,
        y: null,
        text: null,
        created_at: NOW,
        author: { name: '임재혁' },
      },
    ]);

    const view = await service.listAnnotations(41n, 321n);

    expect(view.items[0]).toMatchObject({
      id: '501',
      annotation_type: 'STROKE',
      author_name: '임재혁',
      x: null,
    });
    expect(
      (prisma.practiceAnnotation.findMany as jest.Mock).mock.calls[0][0].orderBy,
    ).toEqual([{ page_number: 'asc' }, { id: 'asc' }]);
  });

  it('Decimal 좌표는 문자열로 접는다', async () => {
    const { prisma, service } = harness();
    (prisma.practiceAnnotation.findMany as jest.Mock).mockResolvedValue([
      {
        id: 502n,
        page_number: 2,
        annotation_type: 'NOTE',
        author_user_id: 41n,
        color: 'var(--worship-pen-black)',
        path: null,
        x: new Prisma.Decimal('0.4210'),
        y: new Prisma.Decimal('0.8800'),
        text: '여기서 반음 내림',
        created_at: NOW,
        author: { name: null },
      },
    ]);

    const view = await service.listAnnotations(41n, 321n);

    expect(view.items[0].x).toBe('0.421');
    expect(view.items[0].y).toBe('0.88');
  });

  it('팀 참가 권한이 없으면 주석을 못 본다', async () => {
    const { service } = harness({ member: false });

    await expect(service.listAnnotations(99n, 321n)).rejects.toBeInstanceOf(
      PracticeForbiddenError,
    );
  });

  it('없는 곡 버전이면 404다', async () => {
    const { prisma, service } = harness();
    (prisma.practiceItemVersion.findFirst as jest.Mock).mockResolvedValue(null);

    await expect(service.listRenders(41n, 321n)).rejects.toBeInstanceOf(PracticeNotFoundError);
  });

  it('합성은 행을 만들지 않고 Outbox 작업만 남긴다', async () => {
    const { prisma, service } = harness();

    const result = await service.requestRender(
      { actorUserId: 41n, practiceItemVersionId: 321n },
      NOW,
    );

    expect(result).toEqual({ accepted: true, render_type: 'INTERMEDIATE' });
    expect((prisma.outboxEvent.create as jest.Mock).mock.calls[0][0].data).toMatchObject({
      aggregate_type: 'PRACTICE_ITEM_VERSION',
      aggregate_id: 321n,
      event_type: 'practice.render.requested',
    });
  });

  it('선 주석에는 고칠 텍스트가 없다', async () => {
    const { service } = harness({ annotation: { author_user_id: 41n, annotation_type: 'STROKE' } });

    await expect(
      service.updateNote({ actorUserId: 41n, annotationId: 501n, text: '메모' }, NOW),
    ).rejects.toBeInstanceOf(PracticeInputError);
  });

  it('본인 메모는 고칠 수 있고 앞뒤 공백은 떨어진다', async () => {
    const { service } = harness({ annotation: { author_user_id: 41n, annotation_type: 'NOTE' } });

    const result = await service.updateNote(
      { actorUserId: 41n, annotationId: 501n, text: '  여기서 쉼  ' },
      NOW,
    );

    expect(result).toEqual({ id: '501', text: '여기서 쉼' });
  });

  it('남의 메모는 인도자만 고친다', async () => {
    const notLeader = harness({ annotation: { author_user_id: 22n, annotation_type: 'NOTE' } });
    await expect(
      notLeader.service.updateNote({ actorUserId: 41n, annotationId: 501n, text: '수정' }, NOW),
    ).rejects.toBeInstanceOf(PracticeForbiddenError);

    const leader = harness({
      leader: true,
      annotation: { author_user_id: 22n, annotation_type: 'NOTE' },
    });
    await expect(
      leader.service.updateNote({ actorUserId: 41n, annotationId: 501n, text: '수정' }, NOW),
    ).resolves.toEqual({ id: '501', text: '수정' });
  });

  it('삭제는 소프트 삭제이며 이미 지워졌으면 아무 일도 하지 않는다', async () => {
    const { prisma, service } = harness({
      annotation: { author_user_id: 41n, annotation_type: 'STROKE' },
    });

    await service.remove({ actorUserId: 41n, annotationId: 501n }, NOW);

    expect((prisma.practiceAnnotation.updateMany as jest.Mock).mock.calls[0][0]).toEqual({
      where: { id: 501n, deleted_at: null },
      data: { deleted_at: NOW },
    });
  });

  it('수정 대상이 그 사이 지워졌으면 되살리지 않고 404다', async () => {
    const { prisma, service } = harness({
      annotation: { author_user_id: 41n, annotation_type: 'NOTE' },
    });
    (prisma.practiceAnnotation.updateMany as jest.Mock).mockResolvedValue({ count: 0 });

    await expect(
      service.updateNote({ actorUserId: 41n, annotationId: 501n, text: '수정' }, NOW),
    ).rejects.toBeInstanceOf(PracticeNotFoundError);
  });
});
