import { SetListConflictError, SetListInputError } from './setlist.errors';

const INT32_MAX = 2_147_483_647;
const INT32_MIN = -2_147_483_648;

export interface ReorderableCue {
  id: bigint;
  sort_order: number;
}

/**
 * 활성 Cue 집합과 orderedIds·expectedItemCount를 대조한다.
 * 불일치면 409 WORSHIP_CONFLICT — 호출 측이 쓰기 전에 검사해야 한다.
 *
 * 곡(TRACK)과 멘트(MOMENT)가 한 목록이므로 kind를 가리지 않고 활성 Cue 전체를 받는다.
 */
export function assertReorderMatchesActiveSet(
  activeCues: readonly ReorderableCue[],
  orderedIds: readonly bigint[],
  expectedItemCount: number,
): void {
  if (!Number.isInteger(expectedItemCount) || expectedItemCount < 0) {
    throw new SetListInputError('expectedItemCount는 0 이상 정수여야 합니다.');
  }
  if (activeCues.length !== expectedItemCount) {
    throw new SetListConflictError('콘티 항목 수가 바뀌었습니다. 목록을 다시 확인하세요.');
  }
  if (orderedIds.length !== activeCues.length) {
    throw new SetListConflictError('콘티 항목 목록이 바뀌었습니다. 목록을 다시 확인하세요.');
  }
  if (new Set(orderedIds.map(String)).size !== orderedIds.length) {
    throw new SetListConflictError('콘티 항목 목록이 바뀌었습니다. 목록을 다시 확인하세요.');
  }
  const activeIds = new Set(activeCues.map((cue) => cue.id));
  for (const id of orderedIds) {
    if (!activeIds.has(id)) {
      throw new SetListConflictError('콘티 항목 목록이 바뀌었습니다. 목록을 다시 확인하세요.');
    }
  }
}

/**
 * 활성 (set_list_id, sort_order) 유일 제약을 깨지 않고 1..n 조밀 재부여한다.
 *
 * 한 트랜잭션에서:
 * 1) 현재 활성 sort_order와 겹치지 않는 임시 구간으로 전항을 옮긴다.
 * 2) orderedIds 순서대로 최종 1..n을 쓴다.
 *
 * 임시 구간은 max(현재)+1 .. 또는 (넘치면) min(현재)-n .. 이라
 * 단계 1의 각 UPDATE가 기존 활성 값·같은 배치의 다른 임시 값과 충돌하지 않는다.
 * 단계 2의 1..n은 임시 구간과 배타적이라 역시 중간 중복이 없다.
 *
 * 개별 sort_order PATCH로 두 칸을 맞바꾸면 중간 상태에서 값이 겹쳐 제약이 터진다.
 * 그래서 순서 변경은 이 배치 경로만 쓴다.
 */
export async function reassignDenseSortOrders(
  orderedIds: readonly bigint[],
  activeCues: readonly ReorderableCue[],
  updateSortOrder: (id: bigint, sortOrder: number) => Promise<void>,
): Promise<void> {
  if (orderedIds.length === 0) return;

  const tempOrders = allocateTemporarySortOrders(activeCues.map((cue) => cue.sort_order));
  for (let index = 0; index < orderedIds.length; index += 1) {
    await updateSortOrder(orderedIds[index]!, tempOrders[index]!);
  }
  for (let index = 0; index < orderedIds.length; index += 1) {
    await updateSortOrder(orderedIds[index]!, index + 1);
  }
}

function allocateTemporarySortOrders(currentOrders: readonly number[]): number[] {
  const n = currentOrders.length;
  if (n === 0) return [];
  const maxOrder = Math.max(...currentOrders);
  const minOrder = Math.min(...currentOrders);
  if (maxOrder <= INT32_MAX - n) {
    const base = maxOrder + 1;
    return Array.from({ length: n }, (_, index) => base + index);
  }
  if (minOrder >= INT32_MIN + n) {
    const base = minOrder - n;
    return Array.from({ length: n }, (_, index) => base + index);
  }
  throw new SetListInputError('sort_order 범위가 재배열을 수행할 수 없습니다.');
}
