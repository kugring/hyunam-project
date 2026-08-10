/**
 * DB CHECK가 실제로 막는지 확인한다.
 *
 * **DB에 연결하므로 routine gate에 넣지 않는다**(검증게이트 §2). migration을 적용한
 * 뒤 `npm run db:verify-constraints`로 따로 돌린다.
 *
 * 제약이 정의돼 있는 것과 거절하는 것은 다르다. 정적 검사(`verify:migration`)는
 * migration.sql에 CHECK 문자열이 있는지만 보므로, 실제로 거절하는지는 여기서만 안다.
 *
 * 모든 트랜잭션을 롤백하므로 데이터는 남지 않는다. 검사용 User도 함께 사라진다.
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function expectReject(label, run) {
  try {
    await prisma.$transaction(async (tx) => {
      const actor = await withActor(tx);
      await run(tx, actor);
      throw new Error('__ROLLBACK__');
    });
    console.log(`FAIL  ${label} — 거절해야 하는데 통과했다`);
    return false;
  } catch (error) {
    const message = String(error?.message ?? error);
    if (message.includes('__ROLLBACK__')) {
      console.log(`FAIL  ${label} — 거절해야 하는데 통과했다`);
      return false;
    }
    const isCheck = /Check constraint|3819|violated/i.test(message);
    console.log(`${isCheck ? 'PASS' : 'FAIL'}  ${label} — ${message.split('\n')[0].slice(0, 90)}`);
    return isCheck;
  }
}

/*
 * 성도 User는 OAuth 최초 로그인으로 생기므로 seed에 없다. 검사용으로 하나 만들고
 * 각 트랜잭션 안에서 함께 롤백한다 — 검사가 DB에 흔적을 남기면 안 된다.
 */
const position = await prisma.churchPosition.findFirst({ select: { id: true } });
if (position === null) {
  console.log('ChurchPosition이 없다. seed를 먼저 넣어야 한다.');
  await prisma.$disconnect();
  process.exit(1);
}

async function withActor(tx) {
  return tx.user.create({
    data: {
      name: 'CHECK 검사용',
      email: `check-${process.pid}@example.invalid`,
      position_id: position.id,
    },
    select: { id: true },
  });
}

let ok = true;

ok =
  (await expectReject('설교자 두 칸을 모두 채우면 거절', (tx, actor) =>
    tx.churchMedia.create({
      data: {
        media_type: 'SERMON',
        title: 'CHECK 검사',
        service_date: new Date('2026-08-09'),
        source_type: 'YOUTUBE_LINK',
        external_url: 'https://www.youtube.com/watch?v=aaaaaaaaaaa',
        preacher_user_id: actor.id,
        preacher_name: '초청 강사',
        created_by_user_id: actor.id,
      },
    }),
  )) && ok;

ok =
  (await expectReject('행사 종료일만 있으면 거절', (tx, actor) =>
    tx.gallery.create({
      data: {
        title: 'CHECK 검사',
        event_end_date: new Date('2026-04-06'),
        created_by_user_id: actor.id,
      },
    }),
  )) && ok;

ok =
  (await expectReject('행사 종료일이 시작일보다 앞서면 거절', (tx, actor) =>
    tx.gallery.create({
      data: {
        title: 'CHECK 검사',
        event_start_date: new Date('2026-04-06'),
        event_end_date: new Date('2026-04-05'),
        created_by_user_id: actor.id,
      },
    }),
  )) && ok;

// 허용돼야 하는 조합도 확인한다. 너무 막는 CHECK는 못 막는 CHECK만큼 나쁘다.
try {
  await prisma.$transaction(async (tx) => {
    const actor = await withActor(tx);
    await tx.gallery.create({
      data: { title: 'CHECK 검사 허용', created_by_user_id: actor.id },
    });
    await tx.gallery.create({
      data: {
        title: 'CHECK 검사 허용2',
        event_start_date: new Date('2026-04-05'),
        created_by_user_id: actor.id,
      },
    });
    throw new Error('__ROLLBACK__');
  });
} catch (error) {
  const message = String(error?.message ?? error);
  const passed = message.includes('__ROLLBACK__');
  console.log(`${passed ? 'PASS' : 'FAIL'}  기간 없음·시작만 있음은 허용`);
  ok = passed && ok;
}

console.log(ok ? '\n모든 CHECK가 의도대로 동작한다.' : '\n확인 필요한 CHECK가 있다.');
await prisma.$disconnect();
process.exit(ok ? 0 : 1);
