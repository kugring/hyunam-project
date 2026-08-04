import {
  activeUniqueWhere,
  activeWhere,
  applyActiveReadFilter,
  deletedWhere,
  isActiveReadOperation,
  SoftDeleteRepository,
  type SoftDeleteDelegate,
} from './index';

type TestEntity = {
  id: bigint;
  deleted_at: Date | null;
};

type TestWhere = {
  id?: bigint;
  name?: string;
  OR?: TestWhere[];
  AND?: unknown[];
  deleted_at?: null | { not: null };
};

function createDelegate() {
  return {
    findFirst: jest.fn<Promise<TestEntity | null>, [{ where: TestWhere }]>(),
    findMany: jest.fn<Promise<TestEntity[]>, [{ where: TestWhere }]>(),
    updateMany: jest.fn<
      Promise<{ count: number }>,
      [{ where: TestWhere; data: { deleted_at: Date | null } }]
    >(),
  } satisfies SoftDeleteDelegate<TestEntity, TestWhere>;
}

describe('soft-delete 조회 조건', () => {
  it('조건이 없으면 활성 조건만 만든다', () => {
    expect(activeWhere()).toEqual({ deleted_at: null });
  });

  it('기존 조건을 변경하지 않고 AND로 활성 조건을 결합한다', () => {
    const original: TestWhere = {
      OR: [{ name: '현암' }, { name: '제이라움' }],
    };

    const result = activeWhere(original);

    expect(result).toEqual({
      AND: [original, { deleted_at: null }],
    });
    expect(original).toEqual({
      OR: [{ name: '현암' }, { name: '제이라움' }],
    });
    expect(result).not.toBe(original);
  });

  it('삭제 행 조건은 deleted_at not null을 사용한다', () => {
    expect(deletedWhere<TestWhere>({ id: 7n })).toEqual({
      AND: [{ id: 7n }, { deleted_at: { not: null } }],
    });
  });

  it('고유 조회는 고유 키를 최상위에 보존한다', () => {
    const original = { id: 8n };

    expect(activeUniqueWhere(original)).toEqual({
      id: 8n,
      deleted_at: null,
    });
    expect(original).toEqual({ id: 8n });
  });
});

describe('activeRecordsExtension의 operation 분류', () => {
  it.each([
    'findUnique',
    'findUniqueOrThrow',
    'findFirst',
    'findFirstOrThrow',
    'findMany',
    'count',
    'aggregate',
    'groupBy',
  ])('%s는 활성 조회로 분류한다', (operation) => {
    expect(isActiveReadOperation(operation)).toBe(true);
  });

  it.each(['create', 'update', 'updateMany', 'delete', 'deleteMany', 'findRaw'])(
    '%s는 자동 필터 대상이 아니다',
    (operation) => {
      expect(isActiveReadOperation(operation)).toBe(false);
    },
  );

  it('read 인자에는 활성 조건을 추가한다', () => {
    const args = { where: { name: '현암' }, take: 20 };

    expect(applyActiveReadFilter('findMany', args)).toEqual({
      where: {
        AND: [{ name: '현암' }, { deleted_at: null }],
      },
      take: 20,
    });
    expect(args).toEqual({ where: { name: '현암' }, take: 20 });
  });

  it('findUnique는 고유 키를 boolean operator 안으로 옮기지 않는다', () => {
    const args = { where: { id: 1n }, select: { id: true } };

    expect(applyActiveReadFilter('findUnique', args)).toEqual({
      where: { id: 1n, deleted_at: null },
      select: { id: true },
    });
  });

  it('write와 raw 인자는 같은 객체를 그대로 전달한다', () => {
    const args = { where: { id: 1n }, data: { name: '변경' } };

    expect(applyActiveReadFilter('update', args)).toBe(args);
    expect(applyActiveReadFilter('findRaw', args)).toBe(args);
  });
});

describe('SoftDeleteRepository', () => {
  it('BigInt id와 활성 조건으로 단일 행을 조회한다', async () => {
    const delegate = createDelegate();
    const entity = { id: 11n, deleted_at: null };
    delegate.findFirst.mockResolvedValue(entity);
    const repository = new SoftDeleteRepository(delegate);

    await expect(repository.findActiveById(11n)).resolves.toBe(entity);
    expect(delegate.findFirst).toHaveBeenCalledWith({
      where: {
        AND: [{ id: 11n }, { deleted_at: null }],
      },
    });
  });

  it('목록 조회에도 활성 조건을 명시한다', async () => {
    const delegate = createDelegate();
    delegate.findMany.mockResolvedValue([]);
    const repository = new SoftDeleteRepository(delegate);

    await repository.findManyActive({ name: '현암' });

    expect(delegate.findMany).toHaveBeenCalledWith({
      where: {
        AND: [{ name: '현암' }, { deleted_at: null }],
      },
    });
  });

  it('활성 행만 주입된 시각으로 소프트 삭제한다', async () => {
    const delegate = createDelegate();
    const deletedAt = new Date('2026-08-04T01:02:03.000Z');
    delegate.updateMany.mockResolvedValue({ count: 1 });
    const repository = new SoftDeleteRepository(delegate, () => deletedAt);

    await expect(repository.softDeleteById(21n)).resolves.toBe(true);
    expect(delegate.updateMany).toHaveBeenCalledWith({
      where: {
        AND: [{ id: 21n }, { deleted_at: null }],
      },
      data: { deleted_at: deletedAt },
    });
  });

  it('이미 삭제된 행의 반복 삭제는 false를 반환한다', async () => {
    const delegate = createDelegate();
    delegate.updateMany.mockResolvedValue({ count: 0 });
    const repository = new SoftDeleteRepository(delegate);

    await expect(repository.softDeleteById(21n)).resolves.toBe(false);
  });

  it('삭제된 행만 deleted_at null로 복원한다', async () => {
    const delegate = createDelegate();
    delegate.updateMany.mockResolvedValue({ count: 1 });
    const repository = new SoftDeleteRepository(delegate);

    await expect(repository.restoreById(31n)).resolves.toBe(true);
    expect(delegate.updateMany).toHaveBeenCalledWith({
      where: {
        AND: [{ id: 31n }, { deleted_at: { not: null } }],
      },
      data: { deleted_at: null },
    });
  });

  it('PK mutation이 2건 이상이면 불변식 오류로 중단한다', async () => {
    const delegate = createDelegate();
    delegate.updateMany.mockResolvedValue({ count: 2 });
    const repository = new SoftDeleteRepository(delegate);

    await expect(repository.restoreById(31n)).rejects.toThrow(
      'SOFT_DELETE_UNEXPECTED_MUTATION_COUNT:2',
    );
  });
});
