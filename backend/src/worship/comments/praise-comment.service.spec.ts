import { Prisma } from '@prisma/client';

import type { PrismaService } from '@/common/database';
import type { PermissionGrantService } from '@/identity/auth';

import {
  PraiseCommentForbiddenError,
  PraiseCommentInputError,
  PraiseCommentNotFoundError,
} from './praise-comment.errors';
import { PraiseCommentService } from './praise-comment.service';

const NOW = new Date('2026-08-08T00:00:00.000Z');

function transactionHarness() {
  return {
    praise: { findFirst: jest.fn().mockResolvedValue({ worship_team_id: 31n }) },
    worshipTeamMember: { findFirst: jest.fn().mockResolvedValue({ id: 1n }) },
    song: { findFirst: jest.fn().mockResolvedValue({ id: 81n }) },
    praiseComment: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 131n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

function prismaWith(
  transaction: ReturnType<typeof transactionHarness>,
  leader: { id: bigint } | null = null,
) {
  return {
    worshipTeamMember: { findFirst: jest.fn().mockResolvedValue(leader) },
    $transaction: jest.fn().mockImplementation((fn: (tx: unknown) => unknown) => fn(transaction)),
  } as unknown as PrismaService;
}

const noGrant = {
  hasOrganizationManagementGrant: jest.fn().mockResolvedValue(false),
} as unknown as PermissionGrantService;

describe('PraiseCommentService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('팀 구성원은 의견을 남긴다', async () => {
    const transaction = transactionHarness();
    const prisma = prismaWith(transaction);

    await expect(
      new PraiseCommentService(prisma, noGrant).create({
        actorUserId: 22n,
        praiseId: 51n,
        content: '  이 곡 어떨까요?  ',
      }),
    ).resolves.toEqual({ commentId: 131n });

    expect(transaction.praiseComment.create.mock.calls[0][0].data).toEqual({
      praise_id: 51n,
      author_user_id: 22n,
      content: '이 곡 어떨까요?',
      song_id: null,
      parent_id: null,
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });

  it('곡을 걸어 추천하면 song_id가 남는다', async () => {
    const transaction = transactionHarness();

    await new PraiseCommentService(prismaWith(transaction), noGrant).create({
      actorUserId: 22n,
      praiseId: 51n,
      content: '이 곡 추천합니다',
      songId: 81n,
    });

    expect(transaction.praiseComment.create.mock.calls[0][0].data.song_id).toBe(81n);
  });

  it('팀 구성원도 인도자도 아니면 거부한다', async () => {
    const transaction = transactionHarness();
    transaction.worshipTeamMember.findFirst.mockResolvedValueOnce(null);

    await expect(
      new PraiseCommentService(prismaWith(transaction, null), noGrant).create({
        actorUserId: 99n,
        praiseId: 51n,
        content: '외부인',
      }),
    ).rejects.toBeInstanceOf(PraiseCommentForbiddenError);
    expect(transaction.praiseComment.create).not.toHaveBeenCalled();
  });

  it('답글에는 답글을 달 수 없다', async () => {
    const transaction = transactionHarness();
    transaction.praiseComment.findFirst.mockResolvedValueOnce({ parent_id: 130n });

    await expect(
      new PraiseCommentService(prismaWith(transaction), noGrant).create({
        actorUserId: 22n,
        praiseId: 51n,
        content: '답글의 답글',
        parentId: 131n,
      }),
    ).rejects.toBeInstanceOf(PraiseCommentInputError);
  });

  it('다른 예배의 댓글에는 답글을 달 수 없다', async () => {
    const transaction = transactionHarness();
    transaction.praiseComment.findFirst.mockResolvedValueOnce(null);

    await expect(
      new PraiseCommentService(prismaWith(transaction), noGrant).create({
        actorUserId: 22n,
        praiseId: 51n,
        content: '답글',
        parentId: 999n,
      }),
    ).rejects.toBeInstanceOf(PraiseCommentNotFoundError);
    expect(transaction.praiseComment.findFirst.mock.calls[0][0].where.praise_id).toBe(51n);
  });

  it('수정은 본인만 — 인도자도 남의 글은 못 고친다', async () => {
    const transaction = transactionHarness();
    transaction.praiseComment.findFirst.mockResolvedValueOnce({ author_user_id: 22n });

    await expect(
      new PraiseCommentService(prismaWith(transaction, { id: 1n }), noGrant).update({
        actorUserId: 11n,
        commentId: 131n,
        content: '고쳐볼까',
      }),
    ).rejects.toBeInstanceOf(PraiseCommentForbiddenError);
    expect(transaction.praiseComment.updateMany).not.toHaveBeenCalled();
  });

  it('삭제는 본인이면 통과하고 답글도 함께 접는다', async () => {
    const transaction = transactionHarness();
    transaction.praiseComment.findFirst.mockResolvedValueOnce({
      author_user_id: 22n,
      praise: { worship_team_id: 31n },
    });

    await new PraiseCommentService(prismaWith(transaction), noGrant).remove(
      { actorUserId: 22n, commentId: 131n },
      NOW,
    );

    expect(transaction.praiseComment.updateMany).toHaveBeenCalledTimes(2);
    expect(transaction.praiseComment.updateMany.mock.calls[1][0].where).toEqual({
      parent_id: 131n,
      deleted_at: null,
    });
  });

  it('인도자는 남의 글도 삭제한다 — 게시판을 정리할 사람이 필요하다', async () => {
    const transaction = transactionHarness();
    transaction.praiseComment.findFirst.mockResolvedValueOnce({
      author_user_id: 22n,
      praise: { worship_team_id: 31n },
    });

    await new PraiseCommentService(prismaWith(transaction, { id: 1n }), noGrant).remove(
      { actorUserId: 11n, commentId: 131n },
      NOW,
    );

    expect(transaction.praiseComment.updateMany).toHaveBeenCalled();
  });

  it('인도자가 아닌 남은 삭제하지 못한다', async () => {
    const transaction = transactionHarness();
    transaction.praiseComment.findFirst.mockResolvedValueOnce({
      author_user_id: 22n,
      praise: { worship_team_id: 31n },
    });

    await expect(
      new PraiseCommentService(prismaWith(transaction, null), noGrant).remove(
        { actorUserId: 33n, commentId: 131n },
        NOW,
      ),
    ).rejects.toBeInstanceOf(PraiseCommentForbiddenError);
    expect(transaction.praiseComment.updateMany).not.toHaveBeenCalled();
  });

  it('빈 본문과 길이 초과를 거부한다', async () => {
    const service = new PraiseCommentService(prismaWith(transactionHarness()), noGrant);
    const base = { actorUserId: 22n, praiseId: 51n };

    await expect(service.create({ ...base, content: '   ' })).rejects.toBeInstanceOf(
      PraiseCommentInputError,
    );
    await expect(service.create({ ...base, content: 'x'.repeat(2001) })).rejects.toBeInstanceOf(
      PraiseCommentInputError,
    );
  });
});
