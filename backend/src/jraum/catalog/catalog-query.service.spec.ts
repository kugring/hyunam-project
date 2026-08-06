import { NotFoundException } from '@nestjs/common';

import { CatalogQueryService } from './catalog-query.service';

describe('CatalogQueryService', () => {
  it('없는 옵션은 404이다', async () => {
    const service = new CatalogQueryService({
      cafeOption: { findFirst: jest.fn().mockResolvedValue(null) },
    } as never);
    await expect(service.getOption(9n)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('카테고리 목록을 정렬한다', async () => {
    const findMany = jest.fn().mockResolvedValue([
      { id: 1n, name: '커피', sort_order: 1 },
    ]);
    const service = new CatalogQueryService({
      menuCategory: { findMany },
    } as never);
    await expect(service.listCategories()).resolves.toEqual([
      { id: '1', name: '커피', sort_order: 1 },
    ]);
  });
});
