import { WorshipConflictError, WorshipInputError } from '../shared';
import {
  assertReorderMatchesActiveSet,
  reassignDenseSortOrders,
} from './reorder-setlist-items';

describe('assertReorderMatchesActiveSet', () => {
  const items = [
    { id: 1n, sort_order: 1 },
    { id: 2n, sort_order: 2 },
    { id: 3n, sort_order: 3 },
  ];

  it('활성 집합과 일치하면 통과한다', () => {
    expect(() => assertReorderMatchesActiveSet(items, [3n, 1n, 2n], 3)).not.toThrow();
  });

  it('expected_item_count 불일치는 409다', () => {
    expect(() => assertReorderMatchesActiveSet(items, [1n, 2n, 3n], 2)).toThrow(
      WorshipConflictError,
    );
  });

  it('누락·초과·중복 id는 409다', () => {
    expect(() => assertReorderMatchesActiveSet(items, [1n, 2n], 3)).toThrow(WorshipConflictError);
    expect(() => assertReorderMatchesActiveSet(items, [1n, 2n, 3n, 4n], 3)).toThrow(
      WorshipConflictError,
    );
    expect(() => assertReorderMatchesActiveSet(items, [1n, 1n, 2n], 3)).toThrow(
      WorshipConflictError,
    );
    expect(() => assertReorderMatchesActiveSet(items, [1n, 2n, 99n], 3)).toThrow(
      WorshipConflictError,
    );
  });

  it('expectedItemCount 형식 오류는 입력 오류다', () => {
    expect(() => assertReorderMatchesActiveSet([], [], 1.5)).toThrow(WorshipInputError);
  });
});

describe('reassignDenseSortOrders', () => {
  it('임시 오프셋 후 1..n으로 역순 재배열한다', async () => {
    const items = [
      { id: 10n, sort_order: 1 },
      { id: 20n, sort_order: 2 },
      { id: 30n, sort_order: 3 },
    ];
    const writes: Array<{ id: bigint; sortOrder: number }> = [];
    await reassignDenseSortOrders([30n, 20n, 10n], items, async (id, sortOrder) => {
      writes.push({ id, sortOrder });
    });

    expect(writes).toEqual([
      { id: 30n, sortOrder: 4 },
      { id: 20n, sortOrder: 5 },
      { id: 10n, sortOrder: 6 },
      { id: 30n, sortOrder: 1 },
      { id: 20n, sortOrder: 2 },
      { id: 10n, sortOrder: 3 },
    ]);
    const phase1 = new Set(writes.slice(0, 3).map((w) => w.sortOrder));
    const phase2 = new Set(writes.slice(3).map((w) => w.sortOrder));
    expect(phase1.size).toBe(3);
    expect(phase2.size).toBe(3);
    expect([...phase1].some((order) => phase2.has(order))).toBe(false);
  });

  it('빈 목록은 쓰기를 하지 않는다', async () => {
    const update = jest.fn();
    await reassignDenseSortOrders([], [], update);
    expect(update).not.toHaveBeenCalled();
  });
});
