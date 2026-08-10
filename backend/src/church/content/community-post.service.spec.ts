import type { PrismaService } from '@/common/database';

import {
  ChurchContentConflictError,
  ChurchContentForbiddenError,
  ChurchContentInputError,
  ChurchContentNotFoundError,
} from './church-content.errors';
import { CommunityPostService } from './community-post.service';
const FIXED_AT = new Date('2026-08-03T09:00:00.000Z');

const AUTHOR_ID = 7n;
const OTHER_ID = 8n;
const POST_ID = 41n;
const NOW = new Date('2026-08-04T09:10:11.012Z');

function storedPost(overrides: Record<string, unknown> = {}) {
  return {
    id: POST_ID,
    title: '기도 부탁드립니다',
    content: '가족을 위해 기도해 주세요.',
    author_user_id: AUTHOR_ID,
    created_at: FIXED_AT,
    author: { name: '이수진', nickname: '수진' },
    deleted_at: null,
    ...overrides,
  };
}

function transactionHarness() {
  return {
    user: {
      findFirst: jest.fn().mockResolvedValue({
        id: AUTHOR_ID,
        churchPosition: { authority_level: 100 },
      }),
    },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue(null) },
    communityPost: {
      findFirst: jest.fn().mockResolvedValue(storedPost()),
      create: jest.fn().mockResolvedValue(storedPost()),
      update: jest.fn().mockResolvedValue(storedPost()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

function service(transaction: object): CommunityPostService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new CommunityPostService(prisma);
}

describe('CommunityPostService.create', () => {
  it('활성 User면 권한 grant 없이 글을 쓴다', async () => {
    const transaction = transactionHarness();

    const created = await service(transaction).create({
      actorUserId: AUTHOR_ID,
      title: '  기도 부탁드립니다  ',
      content: '  가족을 위해 기도해 주세요.  ',
    });

    expect(created).toEqual({
      id: POST_ID,
      title: '기도 부탁드립니다',
      content: '가족을 위해 기도해 주세요.',
      authorUserId: AUTHOR_ID,
      createdAt: new Date('2026-08-03T09:00:00.000Z'),
      authorName: '수진',
      deletedAt: null,
    });
    expect(transaction.userPermissionGrant.findFirst).not.toHaveBeenCalled();
  });

  it('삭제된 User는 글을 쓸 수 없다', async () => {
    const transaction = transactionHarness();
    transaction.user.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).create({ actorUserId: AUTHOR_ID, title: '제목', content: '본문' }),
    ).rejects.toThrow(ChurchContentForbiddenError);
    expect(transaction.communityPost.create).not.toHaveBeenCalled();
  });

  it('제목과 본문을 검증한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).create({ actorUserId: AUTHOR_ID, title: '', content: '본문' }),
    ).rejects.toThrow(ChurchContentInputError);
    await expect(
      service(transaction).create({ actorUserId: AUTHOR_ID, title: '제목', content: '   ' }),
    ).rejects.toThrow(ChurchContentInputError);
  });
});

describe('CommunityPostService.update', () => {
  it('작성자 본인은 권한 grant 없이 수정한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).update({
      actorUserId: AUTHOR_ID,
      postId: POST_ID,
      title: '수정한 제목',
    });

    expect(transaction.userPermissionGrant.findFirst).not.toHaveBeenCalled();
    expect(transaction.communityPost.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { title: '수정한 제목' } }),
    );
  });

  it('타인은 MEDIA_EDIT_ANY가 있어야 수정한다', async () => {
    const transaction = transactionHarness();
    transaction.userPermissionGrant.findFirst.mockResolvedValue({ id: 91n });

    await service(transaction).update({
      actorUserId: OTHER_ID,
      postId: POST_ID,
      content: '수정한 본문',
    });

    expect(transaction.userPermissionGrant.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          grantee_user_id: OTHER_ID,
          permission_code: 'MEDIA_EDIT_ANY',
        }),
      }),
    );
  });

  it('권한 없는 타인은 수정하지 못한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).update({ actorUserId: OTHER_ID, postId: POST_ID, title: '제목' }),
    ).rejects.toThrow(ChurchContentForbiddenError);
    expect(transaction.communityPost.update).not.toHaveBeenCalled();
  });

  it('활성 글이 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.communityPost.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).update({ actorUserId: AUTHOR_ID, postId: POST_ID, title: '제목' }),
    ).rejects.toThrow(ChurchContentNotFoundError);
  });

  it('바꿀 필드가 없으면 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).update({ actorUserId: AUTHOR_ID, postId: POST_ID }),
    ).rejects.toThrow(ChurchContentInputError);
  });
});

describe('CommunityPostService.archive', () => {
  it('작성자 본인은 자기 글을 보관한다', async () => {
    const transaction = transactionHarness();

    const archived = await service(transaction).archive(
      { actorUserId: AUTHOR_ID, postId: POST_ID },
      NOW,
    );

    expect(archived.deletedAt).toEqual(NOW);
    expect(transaction.userPermissionGrant.findFirst).not.toHaveBeenCalled();
  });

  it('타인은 MEDIA_ARCHIVE가 있어야 보관한다', async () => {
    const transaction = transactionHarness();
    transaction.userPermissionGrant.findFirst.mockResolvedValue({ id: 91n });

    await service(transaction).archive({ actorUserId: OTHER_ID, postId: POST_ID }, NOW);

    expect(transaction.userPermissionGrant.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ permission_code: 'MEDIA_ARCHIVE' }),
      }),
    );
  });

  it('권한 없는 타인은 보관하지 못한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).archive({ actorUserId: OTHER_ID, postId: POST_ID }, NOW),
    ).rejects.toThrow(ChurchContentForbiddenError);
    expect(transaction.communityPost.updateMany).not.toHaveBeenCalled();
  });

  it('경쟁 보관으로 CAS가 실패하면 충돌로 처리한다', async () => {
    const transaction = transactionHarness();
    transaction.communityPost.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service(transaction).archive({ actorUserId: AUTHOR_ID, postId: POST_ID }, NOW),
    ).rejects.toThrow(ChurchContentConflictError);
  });
});

describe('CommunityPostService.restore', () => {
  it('직책 레벨 100이면 보관된 글을 복원한다', async () => {
    const transaction = transactionHarness();
    transaction.communityPost.findFirst.mockResolvedValue(storedPost({ deleted_at: NOW }));

    const restored = await service(transaction).restore({
      actorUserId: AUTHOR_ID,
      postId: POST_ID,
    });

    expect(restored.deletedAt).toBeNull();
    expect(transaction.communityPost.updateMany).toHaveBeenCalledWith({
      where: { id: POST_ID, deleted_at: { not: null } },
      data: { deleted_at: null },
    });
  });

  it('작성자 본인이어도 레벨 100 미만이면 복원하지 못한다', async () => {
    const transaction = transactionHarness();
    transaction.communityPost.findFirst.mockResolvedValue(storedPost({ deleted_at: NOW }));
    transaction.user.findFirst.mockResolvedValue({
      id: AUTHOR_ID,
      churchPosition: { authority_level: 90 },
    });

    await expect(
      service(transaction).restore({ actorUserId: AUTHOR_ID, postId: POST_ID }),
    ).rejects.toThrow(ChurchContentForbiddenError);
  });

  it('보관되지 않은 글은 복원 대상이 아니다', async () => {
    const transaction = transactionHarness();
    transaction.communityPost.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).restore({ actorUserId: AUTHOR_ID, postId: POST_ID }),
    ).rejects.toThrow(ChurchContentNotFoundError);
  });
});
