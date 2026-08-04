import { CafeLedgerAccountType, PrismaClient } from '@prisma/client';

import seedData from './seed-data.json';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  await prisma.$transaction(async (transaction) => {
    await Promise.all([
      ...seedData.church_positions.map((position) =>
        transaction.churchPosition.upsert({
          where: { code: position.code },
          create: position,
          update: {
            name: position.name,
            authority_level: position.authority_level,
            display_order: position.display_order,
            deleted_at: null,
          },
        }),
      ),
      ...seedData.cafe_settings.map((setting) =>
        transaction.cafeSetting.upsert({
          where: { key: setting.key },
          create: setting,
          update: {
            value: setting.value,
            deleted_at: null,
          },
        }),
      ),
    ]);

    for (const ledgerAccount of seedData.cafe_ledger_accounts) {
      const accountType = CafeLedgerAccountType[
        ledgerAccount.account_type as keyof typeof CafeLedgerAccountType
      ];
      const existing = await transaction.cafeLedgerAccount.findFirst({
        where: { account_type: accountType, deleted_at: null },
        select: { id: true },
      });
      if (existing === null) {
        await transaction.cafeLedgerAccount.create({
          data: { account_type: accountType, name: ledgerAccount.name },
        });
      } else {
        await transaction.cafeLedgerAccount.update({
          where: { id: existing.id },
          data: { name: ledgerAccount.name, deleted_at: null },
        });
      }
    }
  });
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
