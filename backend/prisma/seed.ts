import { PrismaClient } from '@prisma/client';

import seedData from './seed-data.json';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const positionUpserts = seedData.church_positions.map((position) =>
    prisma.churchPosition.upsert({
      where: { code: position.code },
      create: position,
      update: {
        name: position.name,
        authority_level: position.authority_level,
        display_order: position.display_order,
        deleted_at: null,
      },
    }),
  );

  const settingUpserts = seedData.cafe_settings.map((setting) =>
    prisma.cafeSetting.upsert({
      where: { key: setting.key },
      create: setting,
      update: {
        value: setting.value,
        deleted_at: null,
      },
    }),
  );

  await prisma.$transaction([...positionUpserts, ...settingUpserts]);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
