import { NotFoundException } from '@nestjs/common';
import { CafeAccountType } from '@prisma/client';

import { encodeCursor } from '@/common/http';

import { CafeAccountQueryService } from './cafe-account-query.service';

describe('CafeAccountQueryService', () => {
  function service(prisma: Record<string, unknown> = {}) {
    return new CafeAccountQueryService({
      cafeAccount: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      ...prisma,
    } as never);
  }

  it('목록은 id desc 커서다', async () => {
    const query = service({
      cafeAccount: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 3n,
            account_type: CafeAccountType.USER,
            user_id: 1n,
            team_id: null,
            display_name: 'A',
            pin_change_required: false,
            is_keeper: true,
            wallet: { balance: 100n, deleted_at: null },
          },
          {
            id: 2n,
            account_type: CafeAccountType.TEAM,
            user_id: null,
            team_id: 9n,
            display_name: 'B',
            pin_change_required: true,
            is_keeper: false,
            wallet: { balance: 0n, deleted_at: null },
          },
        ]),
        findFirst: jest.fn(),
      },
    });
    const page = await query.listAccounts({ limit: 1 });
    expect(page.page_info.next_cursor).toBe(encodeCursor(['3']));
  });

  it('없는 계정은 404이다', async () => {
    await expect(service().getAccount(9n)).rejects.toBeInstanceOf(NotFoundException);
  });
});
