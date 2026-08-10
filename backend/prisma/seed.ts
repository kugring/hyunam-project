import { CafeLedgerAccountType, PrismaClient, TagKind } from '@prisma/client';

import seedData from './seed-data.json';
import songSeed from './seed-songs.json';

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

    await seedSongs(transaction);
  });
}

/**
 * 곡 카탈로그 시드.
 *
 * **곡은 팀 소유가 아니라 전역이다.** 청년부가 등록한 곡을 성가대도 쓴다.
 *
 * 제목으로 upsert한다. 여러 번 돌려도 곡이 겹쳐 늘지 않아야 하고, 팀이 화면에서
 * 붙인 출처본·태그를 시드가 지워서도 안 된다 — 그래서 이미 있는 곡은 **건드리지 않는다.**
 */
async function seedSongs(
  transaction: Parameters<Parameters<PrismaClient['$transaction']>[0]>[0],
): Promise<void> {
  const tagIds = new Map<string, bigint>();
  for (const tag of songSeed.tags) {
    const kind = TagKind[tag.kind as keyof typeof TagKind];
    const existing = await transaction.tag.findFirst({
      where: { name: tag.name, kind, deleted_at: null },
      select: { id: true },
    });
    tagIds.set(
      tag.name,
      existing?.id ??
        (await transaction.tag.create({ data: { name: tag.name, kind }, select: { id: true } })).id,
    );
  }

  for (const song of songSeed.songs) {
    const existing = await transaction.song.findFirst({
      where: { primary_title: song.primary_title, deleted_at: null },
      select: { id: true },
    });
    if (existing !== null) continue;

    const created = await transaction.song.create({
      data: { primary_title: song.primary_title },
      select: { id: true },
    });

    for (const [index, title] of song.aliases.entries()) {
      await transaction.songAlias.create({
        data: { song_id: created.id, title, sort_order: index + 1 },
      });
    }

    for (const rendition of song.renditions) {
      await transaction.rendition.create({
        data: {
          song_id: created.id,
          artist: rendition.artist,
          // 확인하지 못한 키는 비워 둔다. 잘못된 키가 콘티에 실리면 연습 때 사고가 난다.
          original_key: rendition.original_key,
          source_note: 'source_note' in rendition ? rendition.source_note : null,
          is_primary: rendition.is_primary,
        },
      });
    }

    for (const tagName of song.tags) {
      const tagId = tagIds.get(tagName);
      if (tagId === undefined) continue;
      await transaction.songTag.create({ data: { song_id: created.id, tag_id: tagId } });
    }
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
