import { ConfigService } from '@nestjs/config';
import { OptionSelectionMode } from '@prisma/client';
import { PrismaService } from '../src/prisma/prisma.service';

export const prisma = new PrismaService();

/** FK 안전 순서로 전체 삭제 (테스트 격리). */
export async function resetDb(): Promise<void> {
  await prisma.orderItemOption.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.pointHistory.deleteMany();
  await prisma.weeklyFreeDrinkUsage.deleteMany();
  await prisma.order.deleteMany();
  await prisma.pointCharge.deleteMany();
  await prisma.menuOption.deleteMany();
  await prisma.option.deleteMany();
  await prisma.optionGroup.deleteMany();
  await prisma.promotion.deleteMany();
  await prisma.menu.deleteMany();
  await prisma.cafeSetting.deleteMany();
  // 교회
  await prisma.praiseSetlistSong.deleteMany();
  await prisma.praiseSetlist.deleteMany();
  await prisma.song.deleteMany();
  await prisma.teamMember.deleteMany();
  await prisma.team.deleteMany();
  await prisma.worshipMaterial.deleteMany();
  await prisma.notice.deleteMany();
  await prisma.fileObject.deleteMany();
  await prisma.account.deleteMany();
  await prisma.user.deleteMany();
  await prisma.department.deleteMany();
}

let seq = 0;
const uid = () => `t${Date.now()}_${seq++}`;

export async function makeUser(overrides: Partial<{ point: number; is_staff: boolean; is_guest: boolean }> = {}) {
  return prisma.user.create({
    data: {
      name: `유저_${uid()}`,
      point: overrides.point ?? 0,
      is_staff: overrides.is_staff ?? false,
      is_guest: overrides.is_guest ?? false,
    },
  });
}

export async function makeMenu(price: number, overrides: Partial<{ is_free: boolean; is_sold_out: boolean }> = {}) {
  return prisma.menu.create({
    data: {
      name: `메뉴_${uid()}`,
      price,
      is_free: overrides.is_free ?? false,
      is_sold_out: overrides.is_sold_out ?? false,
    },
  });
}

/** 옵션 그룹 + 옵션 생성 후 메뉴에 연결. */
export async function makeOptionForMenu(menuId: string, price: number) {
  const group = await prisma.optionGroup.create({
    data: { name: `그룹_${uid()}`, selection_mode: OptionSelectionMode.SINGLE },
  });
  const option = await prisma.option.create({
    data: { group_id: group.id, name: `옵션_${uid()}`, price },
  });
  await prisma.menuOption.create({ data: { menu_id: menuId, option_id: option.id } });
  return option;
}

export async function setAllFree(value: boolean) {
  const existing = await prisma.cafeSetting.findFirst();
  if (existing) {
    await prisma.cafeSetting.update({ where: { id: existing.id }, data: { is_all_free: value } });
  } else {
    await prisma.cafeSetting.create({ data: { is_all_free: value } });
  }
}

/** ConfigService 스텁 — 숫자 기본값이면 숫자로 강제. */
export function makeConfig(): ConfigService {
  return {
    get<T>(key: string, def?: T): T {
      const v = process.env[key];
      if (v === undefined) return def as T;
      return (typeof def === 'number' ? (Number(v) as unknown as T) : (v as unknown as T));
    },
  } as ConfigService;
}

/** RealtimeService 스텁 — emit 호출만 기록. */
export function makeRealtimeStub() {
  return {
    orderCreated: jest.fn(),
    orderUpdated: jest.fn(),
    queueUpdated: jest.fn(),
    pointChargeRequested: jest.fn(),
    pointChargeResolved: jest.fn(),
    orderTts: jest.fn(),
    menuUpdated: jest.fn(),
  };
}

/** TtsService 스텁 — 오디오 없이 텍스트만. */
export function makeTtsStub() {
  return { generateOrderAudio: jest.fn().mockResolvedValue({ text: 'tts', audioBase64: null }) };
}
