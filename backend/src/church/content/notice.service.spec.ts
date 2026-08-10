import { PermissionScopeType } from '@prisma/client';

import type { PrismaService } from '@/common/database';

import {
  ChurchContentConflictError,
  ChurchContentForbiddenError,
  ChurchContentInputError,
  ChurchContentNotFoundError,
} from './church-content.errors';
import { NoticeService } from './notice.service';
const FIXED_AT = new Date('2026-08-03T09:00:00.000Z');

const ACTOR_ID = 7n;
const NOTICE_ID = 31n;
const NOW = new Date('2026-08-04T09:10:11.012Z');

function storedNotice(overrides: Record<string, unknown> = {}) {
  return {
    id: NOTICE_ID,
    title: '주일 예배 안내',
    content: '이번 주 예배는 오전 11시입니다.',
    is_pinned: false,
    created_by_user_id: ACTOR_ID,
    created_at: FIXED_AT,
    createdBy: { name: '이수진', nickname: '수진' },
    deleted_at: null,
    ...overrides,
  };
}

function transactionHarness(overrides: Record<string, unknown> = {}) {
  return {
    user: {
      findFirst: jest.fn().mockResolvedValue({
        id: ACTOR_ID,
        churchPosition: { authority_level: 100 },
      }),
    },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue({ id: 91n }) },
    notice: {
      findFirst: jest.fn().mockResolvedValue(storedNotice()),
      create: jest.fn().mockResolvedValue(storedNotice()),
      update: jest.fn().mockResolvedValue(storedNotice()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    ...overrides,
  };
}

function service(transaction: object): NoticeService {
  const prisma = {
    $transaction: jest
      .fn()
      .mockImplementation((callback: (value: object) => unknown) => callback(transaction)),
  } as unknown as PrismaService;
  return new NoticeService(prisma);
}

describe('NoticeService.create', () => {
  it('MEDIA_UPLOAD 권한이 있으면 공지를 만든다', async () => {
    const transaction = transactionHarness();

    const created = await service(transaction).create({
      actorUserId: ACTOR_ID,
      title: '  주일 예배 안내  ',
      content: '  이번 주 예배는 오전 11시입니다.  ',
    });

    expect(created).toEqual({
      id: NOTICE_ID,
      title: '주일 예배 안내',
      content: '이번 주 예배는 오전 11시입니다.',
      isPinned: false,
      createdByUserId: ACTOR_ID,
      createdAt: new Date('2026-08-03T09:00:00.000Z'),
      authorName: '수진',
      deletedAt: null,
    });
    expect(transaction.notice.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          title: '주일 예배 안내',
          content: '이번 주 예배는 오전 11시입니다.',
          is_pinned: false,
          created_by_user_id: ACTOR_ID,
          // created_at은 넘기지 않는다 — Prisma @default(now())가 채운다.
        },
      }),
    );
    expect(transaction.userPermissionGrant.findFirst).toHaveBeenCalledWith({
      where: {
        grantee_user_id: ACTOR_ID,
        permission_code: 'MEDIA_UPLOAD',
        scope_type: PermissionScopeType.GLOBAL,
        scope_id: null,
        deleted_at: null,
      },
      select: { id: true },
    });
  });

  it('MEDIA_UPLOAD 권한이 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.userPermissionGrant.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).create({ actorUserId: ACTOR_ID, title: '제목', content: '본문' }),
    ).rejects.toThrow(ChurchContentForbiddenError);
    expect(transaction.notice.create).not.toHaveBeenCalled();
  });

  it('삭제된 User는 공지를 만들 수 없다', async () => {
    const transaction = transactionHarness();
    transaction.user.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).create({ actorUserId: ACTOR_ID, title: '제목', content: '본문' }),
    ).rejects.toThrow(ChurchContentForbiddenError);
  });

  it('제목과 본문을 검증한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).create({ actorUserId: ACTOR_ID, title: '   ', content: '본문' }),
    ).rejects.toThrow(ChurchContentInputError);
    await expect(
      service(transaction).create({
        actorUserId: ACTOR_ID,
        title: '가'.repeat(251),
        content: '본문',
      }),
    ).rejects.toThrow(ChurchContentInputError);
    await expect(
      service(transaction).create({ actorUserId: ACTOR_ID, title: '제목', content: '  ' }),
    ).rejects.toThrow(ChurchContentInputError);
    expect(transaction.notice.create).not.toHaveBeenCalled();
  });

  it('actorUserId가 양수 BIGINT가 아니면 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).create({ actorUserId: 0n, title: '제목', content: '본문' }),
    ).rejects.toThrow(ChurchContentInputError);
  });
});

describe('NoticeService.update', () => {
  it('본인 공지는 MEDIA_EDIT_OWN을 요구한다', async () => {
    const transaction = transactionHarness();

    await service(transaction).update({
      actorUserId: ACTOR_ID,
      noticeId: NOTICE_ID,
      title: '수정한 제목',
    });

    expect(transaction.userPermissionGrant.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ permission_code: 'MEDIA_EDIT_OWN' }),
      }),
    );
  });

  it('타인 공지는 MEDIA_EDIT_ANY를 요구한다', async () => {
    const transaction = transactionHarness();
    transaction.notice.findFirst.mockResolvedValue(storedNotice({ created_by_user_id: 999n, created_at: FIXED_AT, createdBy: { name: '이수진', nickname: '수진' } }));

    await service(transaction).update({
      actorUserId: ACTOR_ID,
      noticeId: NOTICE_ID,
      content: '수정한 본문',
    });

    expect(transaction.userPermissionGrant.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ permission_code: 'MEDIA_EDIT_ANY' }),
      }),
    );
  });

  it('활성 공지가 없으면 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.notice.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).update({ actorUserId: ACTOR_ID, noticeId: NOTICE_ID, title: '제목' }),
    ).rejects.toThrow(ChurchContentNotFoundError);
  });

  it('바꿀 필드가 하나도 없으면 거절한다', async () => {
    const transaction = transactionHarness();

    await expect(
      service(transaction).update({ actorUserId: ACTOR_ID, noticeId: NOTICE_ID }),
    ).rejects.toThrow(ChurchContentInputError);
    expect(transaction.notice.findFirst).not.toHaveBeenCalled();
  });

  it('is_pinned만 바꿀 수 있다', async () => {
    const transaction = transactionHarness();

    await service(transaction).update({
      actorUserId: ACTOR_ID,
      noticeId: NOTICE_ID,
      isPinned: true,
    });

    expect(transaction.notice.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { is_pinned: true } }),
    );
  });
});

describe('NoticeService.archive', () => {
  it('MEDIA_ARCHIVE 권한으로 보관하고 deleted_at을 기록한다', async () => {
    const transaction = transactionHarness();

    const archived = await service(transaction).archive(
      { actorUserId: ACTOR_ID, noticeId: NOTICE_ID },
      NOW,
    );

    expect(archived.deletedAt).toEqual(NOW);
    expect(transaction.notice.updateMany).toHaveBeenCalledWith({
      where: { id: NOTICE_ID, deleted_at: null },
      data: { deleted_at: NOW },
    });
    expect(transaction.userPermissionGrant.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ permission_code: 'MEDIA_ARCHIVE' }),
      }),
    );
  });

  it('경쟁 보관으로 CAS가 실패하면 충돌로 처리한다', async () => {
    const transaction = transactionHarness();
    transaction.notice.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service(transaction).archive({ actorUserId: ACTOR_ID, noticeId: NOTICE_ID }, NOW),
    ).rejects.toThrow(ChurchContentConflictError);
  });

  it('권한이 없으면 보관하지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.userPermissionGrant.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).archive({ actorUserId: ACTOR_ID, noticeId: NOTICE_ID }, NOW),
    ).rejects.toThrow(ChurchContentForbiddenError);
    expect(transaction.notice.updateMany).not.toHaveBeenCalled();
  });
});

describe('NoticeService.restore', () => {
  it('직책 레벨 100이면 보관된 공지를 복원한다', async () => {
    const transaction = transactionHarness();
    transaction.notice.findFirst.mockResolvedValue(storedNotice({ deleted_at: NOW }));

    const restored = await service(transaction).restore({
      actorUserId: ACTOR_ID,
      noticeId: NOTICE_ID,
    });

    expect(restored.deletedAt).toBeNull();
    expect(transaction.notice.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: NOTICE_ID, deleted_at: { not: null } } }),
    );
    expect(transaction.notice.updateMany).toHaveBeenCalledWith({
      where: { id: NOTICE_ID, deleted_at: { not: null } },
      data: { deleted_at: null },
    });
  });

  it('직책 레벨이 100 미만이면 복원하지 않는다', async () => {
    const transaction = transactionHarness();
    transaction.notice.findFirst.mockResolvedValue(storedNotice({ deleted_at: NOW }));
    transaction.user.findFirst.mockResolvedValue({
      id: ACTOR_ID,
      churchPosition: { authority_level: 90 },
    });

    await expect(
      service(transaction).restore({ actorUserId: ACTOR_ID, noticeId: NOTICE_ID }),
    ).rejects.toThrow(ChurchContentForbiddenError);
    expect(transaction.notice.updateMany).not.toHaveBeenCalled();
  });

  it('MEDIA_ARCHIVE 권한만으로는 복원할 수 없다', async () => {
    const transaction = transactionHarness();
    transaction.notice.findFirst.mockResolvedValue(storedNotice({ deleted_at: NOW }));
    transaction.user.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).restore({ actorUserId: ACTOR_ID, noticeId: NOTICE_ID }),
    ).rejects.toThrow(ChurchContentForbiddenError);
  });

  it('보관되지 않은 공지는 복원 대상이 아니다', async () => {
    const transaction = transactionHarness();
    transaction.notice.findFirst.mockResolvedValue(null);

    await expect(
      service(transaction).restore({ actorUserId: ACTOR_ID, noticeId: NOTICE_ID }),
    ).rejects.toThrow(ChurchContentNotFoundError);
  });

  it('경쟁 복원으로 CAS가 실패하면 충돌로 처리한다', async () => {
    const transaction = transactionHarness();
    transaction.notice.findFirst.mockResolvedValue(storedNotice({ deleted_at: NOW }));
    transaction.notice.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service(transaction).restore({ actorUserId: ACTOR_ID, noticeId: NOTICE_ID }),
    ).rejects.toThrow(ChurchContentConflictError);
  });
});
