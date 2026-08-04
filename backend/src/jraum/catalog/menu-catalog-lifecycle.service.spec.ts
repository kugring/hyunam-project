import { PrismaService } from '@/common/database';

import {
  CatalogConflictError,
  CatalogInputError,
  CatalogPermissionError,
  PromotionConfigurationError,
} from './catalog.errors';
import { MenuCatalogLifecycleService } from './menu-catalog-lifecycle.service';

const NOW = new Date('2026-08-04T03:00:00.000Z');

function transaction() {
  return {
    user: { findFirst: jest.fn().mockResolvedValue({ id: 11n }) },
    menuCategory: {
      findFirst: jest.fn().mockResolvedValue({ id: 21n }),
      create: jest.fn().mockResolvedValue({ id: 21n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    cafeMenu: {
      findFirst: jest.fn().mockResolvedValue({ id: 31n }),
      create: jest.fn().mockResolvedValue({ id: 31n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    optionGroup: {
      findFirst: jest.fn().mockResolvedValue({
        id: 41n,
        min_select: 0,
        max_select: 1,
        options: [],
      }),
      create: jest.fn().mockResolvedValue({ id: 41n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    cafeOption: {
      findFirst: jest.fn().mockResolvedValue({ id: 51n, option_group_id: 41n }),
      create: jest.fn().mockResolvedValue({ id: 51n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    cafeMenuOptionGroup: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 61n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    promotion: {
      findFirst: jest.fn().mockResolvedValue({ id: 71n }),
      create: jest.fn().mockResolvedValue({ id: 71n }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    fileObject: { findFirst: jest.fn().mockResolvedValue({ id: 81n }) },
    auditLog: { create: jest.fn().mockResolvedValue({ id: 91n }) },
    outboxEvent: { create: jest.fn().mockResolvedValue({ id: 92n }) },
  };
}

function harness() {
  const tx = transaction();
  const prisma = {
    $transaction: jest.fn(async (callback: (value: typeof tx) => unknown) => callback(tx)),
  };
  return {
    tx,
    prisma,
    service: new MenuCatalogLifecycleService(prisma as unknown as PrismaService),
  };
}

const fixedPromotion = {
  actorUserId: 11n,
  name: '천 원 할인',
  promotionType: 'FIXED_AMOUNT',
  conditions: { schema_version: 1, combinability: 'EXCLUSIVE' },
  benefit: { schema_version: 1, discount_amount: '1000' },
  startsAt: NOW,
  endsAt: null,
  priority: 100,
};

describe('MenuCatalogLifecycleService', () => {
  it('keeper가 PUBLIC 이미지의 메뉴를 만들고 감사·outbox 기록을 남긴다', async () => {
    const { service, tx } = harness();

    await expect(
      service.createMenu(
        {
          actorUserId: 11n,
          categoryId: 21n,
          name: '  현암 라떼  ',
          basePrice: 4_500n,
          description: ' 따뜻한 라떼 ',
          imageFileId: 81n,
          sortOrder: 2,
        },
        NOW,
      ),
    ).resolves.toBe(31n);

    expect(tx.fileObject.findFirst).toHaveBeenCalledWith({
      where: { id: 81n, access_scope: 'PUBLIC', deleted_at: null },
      select: { id: true },
    });
    expect(tx.cafeMenu.create).toHaveBeenCalledWith({
      data: {
        category_id: 21n,
        name: '현암 라떼',
        base_price: 4_500n,
        description: '따뜻한 라떼',
        image_file_id: 81n,
        sort_order: 2,
      },
      select: { id: true },
    });
    expect(tx.auditLog.create).toHaveBeenCalledTimes(1);
    expect(tx.outboxEvent.create).toHaveBeenCalledTimes(1);
  });

  it('활성 카페지기가 아니면 변경을 거부한다', async () => {
    const { service, tx } = harness();
    tx.user.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.createCategory({ actorUserId: 11n, name: '커피', sortOrder: 0 }, NOW),
    ).rejects.toBeInstanceOf(CatalogPermissionError);
    expect(tx.menuCategory.create).not.toHaveBeenCalled();
  });

  it('required/min/max 조합을 트랜잭션 전에 검증한다', () => {
    const { service, prisma } = harness();

    expect(() =>
      service.createOptionGroup(
        {
          actorUserId: 11n,
          name: '온도',
          required: true,
          minSelect: 0,
          maxSelect: 1,
        },
        NOW,
      ),
    ).toThrow(CatalogInputError);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('삭제된 메뉴-옵션그룹 연결은 같은 ID로 복원한다', async () => {
    const { service, tx } = harness();
    tx.optionGroup.findFirst
      .mockResolvedValueOnce({ id: 41n })
      .mockResolvedValueOnce({ min_select: 1, max_select: 2, options: [{ id: 51n }] });
    tx.cafeMenuOptionGroup.findFirst.mockResolvedValueOnce({
      id: 61n,
      deleted_at: new Date('2026-08-01T00:00:00.000Z'),
    });

    await expect(
      service.attachOptionGroup(
        { actorUserId: 11n, menuId: 31n, optionGroupId: 41n, sortOrder: 3 },
        NOW,
      ),
    ).resolves.toBe(61n);
    expect(tx.cafeMenuOptionGroup.create).not.toHaveBeenCalled();
    expect(tx.cafeMenuOptionGroup.updateMany).toHaveBeenCalledWith({
      where: { id: 61n, deleted_at: { not: null } },
      data: { deleted_at: null, sort_order: 3 },
    });
  });

  it('연결 시 기본 옵션 수가 선택 범위를 벗어나면 거부한다', async () => {
    const { service, tx } = harness();
    tx.optionGroup.findFirst
      .mockResolvedValueOnce({ id: 41n })
      .mockResolvedValueOnce({ min_select: 1, max_select: 2, options: [] });

    await expect(
      service.attachOptionGroup(
        { actorUserId: 11n, menuId: 31n, optionGroupId: 41n, sortOrder: 0 },
        NOW,
      ),
    ).rejects.toBeInstanceOf(CatalogConflictError);
    expect(tx.cafeMenuOptionGroup.create).not.toHaveBeenCalled();
  });

  it('CafeOption의 기본 선택 여부를 저장한다', async () => {
    const { service, tx } = harness();
    tx.cafeMenuOptionGroup.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.createOption(
        {
          actorUserId: 11n,
          optionGroupId: 41n,
          name: 'HOT',
          additionalPrice: 0n,
          isDefault: true,
          sortOrder: 0,
        },
        NOW,
      ),
    ).resolves.toBe(51n);
    expect(tx.cafeOption.create).toHaveBeenCalledWith({
      data: {
        option_group_id: 41n,
        name: 'HOT',
        additional_price: 0n,
        is_default: true,
        sort_order: 0,
      },
      select: { id: true },
    });
  });

  it('활성 메뉴 연결이 있는 OptionGroup은 삭제하지 않는다', async () => {
    const { service, tx } = harness();
    tx.cafeMenuOptionGroup.findFirst.mockResolvedValueOnce({ id: 61n });

    await expect(
      service.delete(
        { actorUserId: 11n, entityType: 'OPTION_GROUP', entityId: 41n },
        NOW,
      ),
    ).rejects.toBeInstanceOf(CatalogConflictError);
    expect(tx.optionGroup.updateMany).not.toHaveBeenCalled();
  });
  it('Promotion JSON v1과 기간을 엄격하게 검증한다', async () => {
    const { service, tx } = harness();

    expect(() =>
      service.createPromotion(
        { ...fixedPromotion, conditions: { schema_version: 2, combinability: 'EXCLUSIVE' } },
        NOW,
      ),
    ).toThrow(PromotionConfigurationError);
    expect(() =>
      service.createPromotion(
        { ...fixedPromotion, endsAt: new Date('2026-08-04T02:59:59.000Z') },
        NOW,
      ),
    ).toThrow(CatalogInputError);

    await expect(service.createPromotion(fixedPromotion, NOW)).resolves.toBe(71n);
    expect(tx.promotion.create).toHaveBeenCalledTimes(1);
  });

  it('활성 메뉴가 있는 카테고리는 삭제하지 않는다', async () => {
    const { service, tx } = harness();

    await expect(
      service.delete(
        { actorUserId: 11n, entityType: 'MENU_CATEGORY', entityId: 21n },
        NOW,
      ),
    ).rejects.toBeInstanceOf(CatalogConflictError);
    expect(tx.menuCategory.updateMany).not.toHaveBeenCalled();
  });

  it('메뉴 복원 시 활성 카테고리와 PUBLIC 이미지를 다시 확인한다', async () => {
    const { service, tx } = harness();
    tx.cafeMenu.findFirst
      .mockResolvedValueOnce({ id: 31n })
      .mockResolvedValueOnce({ category_id: 21n, image_file_id: 81n });
    tx.fileObject.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.restore(
        { actorUserId: 11n, entityType: 'CAFE_MENU', entityId: 31n },
        NOW,
      ),
    ).rejects.toBeInstanceOf(CatalogConflictError);
    expect(tx.cafeMenu.updateMany).not.toHaveBeenCalled();
  });

  it.each(['P2002', 'P2034'])('Prisma %s 경쟁 오류를 도메인 충돌로 정규화한다', async (code) => {
    const { service, prisma } = harness();
    prisma.$transaction.mockRejectedValueOnce({ code });

    await expect(
      service.createCategory({ actorUserId: 11n, name: '커피', sortOrder: 0 }, NOW),
    ).rejects.toBeInstanceOf(CatalogConflictError);
  });
});
