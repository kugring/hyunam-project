import { apiRequest } from '@/lib/api/client';
import { getApiConfig } from '@/lib/api/config';
import type { ApiSuccess, ListData } from '@/lib/api/envelope';
import { fixtureList, ORDER_FIXTURES, type OrderFixture } from '@/lib/api/fixtures';

/**
 * 주문 목록. live off면 fixture.
 * OpenAPI `GET /jraum/orders` — 필터·커서 정밀화는 P7.
 */
export async function listOrders(options?: {
  limit?: number;
  signal?: AbortSignal;
}): Promise<ApiSuccess<ListData<OrderFixture>>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureList(ORDER_FIXTURES, options?.limit ?? 20, 'fixture-orders');
  }

  return apiRequest<ListData<OrderFixture>>({
    path: '/jraum/orders',
    query: { limit: options?.limit },
    signal: options?.signal,
    config,
  });
}
