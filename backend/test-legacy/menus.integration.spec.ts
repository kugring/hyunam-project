import { OptionSelectionMode } from '@prisma/client';
import { MenusService } from '../src/menus/menus.service';
import { makeMenu, makeRealtimeStub, prisma, resetDb } from './helpers';

describe('MenusService (DB 통합)', () => {
  let menus: MenusService;
  let realtime: ReturnType<typeof makeRealtimeStub>;

  beforeAll(() => {
    realtime = makeRealtimeStub();
    menus = new MenusService(prisma, realtime as never);
  });
  beforeEach(async () => {
    await resetDb();
    jest.clearAllMocks();
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('메뉴 생성 시 menu:updated 방송', async () => {
    const menu = await menus.createMenu({ name: '아메리카노', price: 3000 });
    expect(menu.id).toBeTruthy();
    expect(realtime.menuUpdated).toHaveBeenCalledTimes(1);
  });

  it('reorder: display_order 일괄 갱신', async () => {
    const a = await makeMenu(3000);
    const b = await makeMenu(3500);
    await menus.reorderMenus({
      items: [
        { id: a.id, display_order: 5 },
        { id: b.id, display_order: 1 },
      ],
    });
    const list = await menus.findAllAdmin();
    expect(list[0].id).toBe(b.id); // display_order 1이 먼저
  });

  it('is_default: SINGLE 그룹 기본값 2개 → VALIDATION', async () => {
    const menu = await makeMenu(3000);
    const group = await prisma.optionGroup.create({
      data: { name: '온도', selection_mode: OptionSelectionMode.SINGLE },
    });
    const hot = await prisma.option.create({ data: { group_id: group.id, name: '뜨겁게', price: 0 } });
    const ice = await prisma.option.create({ data: { group_id: group.id, name: '차갑게', price: 0 } });

    await expect(
      menus.linkMenuOptions(menu.id, {
        options: [
          { option_id: hot.id, is_default: true },
          { option_id: ice.id, is_default: true },
        ],
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION' });
  });

  it('is_default: SINGLE 그룹 기본값 1개는 정상', async () => {
    const menu = await makeMenu(3000);
    const group = await prisma.optionGroup.create({
      data: { name: '온도', selection_mode: OptionSelectionMode.SINGLE },
    });
    const hot = await prisma.option.create({ data: { group_id: group.id, name: '뜨겁게', price: 0 } });
    const ice = await prisma.option.create({ data: { group_id: group.id, name: '차갑게', price: 0 } });

    const res = await menus.linkMenuOptions(menu.id, {
      options: [
        { option_id: hot.id, is_default: true },
        { option_id: ice.id, is_default: false },
      ],
    });
    expect(res.ok).toBe(true);
  });
});
