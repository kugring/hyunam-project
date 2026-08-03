/**
 * 시드 스켈레톤 — 최초 카페지기, CafeSetting 싱글톤, 공용 게스트 계정.
 * 실제 비밀번호·PIN은 환경에 맞게 채워 넣을 것. 골격 단계 최소 시드.
 * 실행: npm run db:seed (DB 준비 후)
 */
import { PrismaClient, Role } from '@prisma/client';
import * as argon2 from 'argon2';
import { pinLookup as computePinLookup } from '../src/auth/pin.util';

const prisma = new PrismaClient();

// 실제 인증(src/auth/pin.util)과 동일한 HMAC 규칙을 써야 시드 계정이 PIN 로그인 가능.
const PIN_SECRET = process.env.PIN_LOOKUP_SECRET ?? '';
if (!PIN_SECRET) {
  throw new Error('PIN_LOOKUP_SECRET 환경변수가 필요합니다 (.env 확인).');
}
function pinLookup(pin: string): string {
  return computePinLookup(pin, PIN_SECRET);
}

async function main() {
  // 1) CafeSetting 싱글톤 1행
  const settingCount = await prisma.cafeSetting.count();
  if (settingCount === 0) {
    await prisma.cafeSetting.create({ data: { is_all_free: false } });
    console.log('✓ CafeSetting 생성');
  }

  // 2) 최초 카페지기 (password: changeme / pin: 0000 — 반드시 교체)
  const keeperPin = '0000';
  const keeper = await prisma.user.upsert({
    where: { pin_lookup: pinLookup(keeperPin) },
    update: {},
    create: {
      name: '최초관리자',
      role: Role.CAFE_KEEPER,
      password_hash: await argon2.hash('changeme'),
      pin_hash: await argon2.hash(keeperPin),
      pin_lookup: pinLookup(keeperPin),
    },
  });
  console.log(`✓ 카페지기: ${keeper.id}`);

  // 3) 공용 게스트 계정 (현금 전용, 호출명은 주문 시 성경 인물로 부여)
  const guestPin = '9999';
  await prisma.user.upsert({
    where: { pin_lookup: pinLookup(guestPin) },
    update: {},
    create: {
      name: '게스트',
      is_guest: true,
      pin_hash: await argon2.hash(guestPin),
      pin_lookup: pinLookup(guestPin),
    },
  });
  console.log('✓ 공용 게스트 계정');

  // 4) 샘플 메뉴 (스모크 테스트·개발용)
  if ((await prisma.menu.count()) === 0) {
    await prisma.menu.createMany({
      data: [
        { name: '아메리카노', price: 3000, category: '커피', display_order: 1 },
        { name: '카페라떼', price: 3500, category: '커피', display_order: 2 },
      ],
    });
    console.log('✓ 샘플 메뉴');
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
