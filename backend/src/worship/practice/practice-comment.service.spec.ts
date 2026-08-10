import type { PrismaService } from '@/common/database';
import type { PermissionGrantService } from '@/identity/auth';
import type { PositionLevelService } from '@/identity/positions';

import { PracticeCommentService } from './practice-comment.service';
import {
  PracticeForbiddenError,
  PracticeInputError,
  PracticeNotFoundError,
} from './practice.errors';

const NOW = new Date('2026-08-08T00:00:00.000Z');
const TEAM_CHAIN = { practiceRoom: { setList: { worship_team_id: 31n } } };

function harness(
  options: {
    member?: boolean;
    leader?: boolean;
    comment?: { author_user_id: bigint } | null;
    itemMissing?: boolean;
  } = {},
) {
  const prisma = {
    practiceRoomItem: {
      findFirst: jest
        .fn()
        .mockResolvedValue(options.itemMissing === true ? null : TEAM_CHAIN),
    },
    practiceComment: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(
        options.comment === null
          ? null
          : {
              author_user_id: options.comment?.author_user_id ?? 41n,
              practiceRoomItem: TEAM_CHAIN,
            },
      ),
      create: jest.fn().mockImplementation(({ data }: { data: { content: string } }) =>
        Promise.resolve({
          id: 601n,
          practice_room_item_id: 311n,
          author_user_id: 41n,
          content: data.content,
          created_at: NOW,
          author: { name: '임재혁' },
        }),
      ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    worshipTeam: { findFirst: jest.fn().mockResolvedValue({ id: 31n }) },
    worshipTeamMember: {
      findFirst: jest.fn().mockImplementation((args: { where: { is_leader?: boolean } }) => {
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

  return { prisma, service: new PracticeCommentService(prisma, grants, levels) };
}

describe('PracticeCommentService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('시간순으로 준다 — 연습 중 대화는 최신이 아래로 쌓인다', async () => {
    const { prisma, service } = harness();

    await service.list(41n, 311n);

    expect((prisma.practiceComment.findMany as jest.Mock).mock.calls[0][0].orderBy).toEqual([
      { id: 'asc' },
    ]);
  });

  it('방에 들어올 수 있으면 쓸 수 있다 — 인도자만이 아니다', async () => {
    const { service } = harness({ leader: false });

    const created = await service.create({
      actorUserId: 41n,
      practiceRoomItemId: 311n,
      content: '여기 반음 내려서 가요',
    });

    expect(created).toMatchObject({ id: '601', content: '여기 반음 내려서 가요' });
  });

  it('앞뒤 공백은 떨어지고 빈 글은 막는다', async () => {
    const { service } = harness();

    await expect(service.create({ actorUserId: 41n, practiceRoomItemId: 311n, content: '   ' }))
      .rejects.toBeInstanceOf(PracticeInputError);

    const created = await service.create({
      actorUserId: 41n,
      practiceRoomItemId: 311n,
      content: '  드럼 필인 뒤에  ',
    });
    expect(created.content).toBe('드럼 필인 뒤에');
  });

  it('2000자를 넘으면 막는다', async () => {
    const { service } = harness();

    await expect(
      service.create({ actorUserId: 41n, practiceRoomItemId: 311n, content: 'ㄱ'.repeat(2001) }),
    ).rejects.toBeInstanceOf(PracticeInputError);
  });

  it('팀 참가 권한이 없으면 읽지도 쓰지도 못한다', async () => {
    const { service } = harness({ member: false });

    await expect(service.list(99n, 311n)).rejects.toBeInstanceOf(PracticeForbiddenError);
    await expect(
      service.create({ actorUserId: 99n, practiceRoomItemId: 311n, content: '안녕' }),
    ).rejects.toBeInstanceOf(PracticeForbiddenError);
  });

  it('없는 연습방 곡이면 404다', async () => {
    const { service } = harness({ itemMissing: true });

    await expect(service.list(41n, 311n)).rejects.toBeInstanceOf(PracticeNotFoundError);
  });

  it('본인 글은 지울 수 있다', async () => {
    const { prisma, service } = harness({ comment: { author_user_id: 41n } });

    await service.remove({ actorUserId: 41n, commentId: 601n }, NOW);

    expect((prisma.practiceComment.updateMany as jest.Mock).mock.calls[0][0]).toEqual({
      where: { id: 601n, deleted_at: null },
      data: { deleted_at: NOW },
    });
  });

  it('남의 글은 인도자만 지운다', async () => {
    const notLeader = harness({ comment: { author_user_id: 22n } });
    await expect(
      notLeader.service.remove({ actorUserId: 41n, commentId: 601n }, NOW),
    ).rejects.toBeInstanceOf(PracticeForbiddenError);

    const leader = harness({ leader: true, comment: { author_user_id: 22n } });
    await expect(
      leader.service.remove({ actorUserId: 41n, commentId: 601n }, NOW),
    ).resolves.toBeUndefined();
  });
});
