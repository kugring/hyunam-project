import type { ClaimedOutboxEvent } from '@/common/outbox';

import {
  cafeAccountRoom,
  KEEPER_CAFE_ROOM,
  KIOSK_BROADCAST_ROOM,
  kioskRoom,
} from './realtime-rooms';

export interface CafeSocketEmission {
  eventName: string;
  rooms: string[];
  payload: Record<string, unknown>;
}

/**
 * Outbox event_type → §11.2 소켓 이벤트·room.
 * DB 조회가 필요한 wallet→account 변환은 호출자가 cafeAccountId를 채워 넣는다.
 */
export function mapCafeOutboxEvent(
  event: ClaimedOutboxEvent,
  context: { cafeAccountId?: bigint | null } = {},
): CafeSocketEmission[] {
  const payload = asRecord(event.payload);
  switch (event.eventType) {
    case 'CASH_ORDER_REQUEST_CREATED':
      return [
        {
          eventName: 'cashRequest:created',
          rooms: cashRooms(payload),
          payload,
        },
      ];
    case 'CASH_ORDER_REQUEST_STATUS_CHANGED': {
      const status = typeof payload.status === 'string' ? payload.status : '';
      const eventName =
        status === 'CONFIRMED'
          ? 'cashRequest:confirmed'
          : status === 'CANCELLED'
            ? 'cashRequest:cancelled'
            : status === 'EXPIRED'
              ? 'cashRequest:expired'
              : null;
      if (eventName === null) return [];
      return [{ eventName, rooms: cashRooms(payload), payload }];
    }
    case 'CAFE_ORDER_CREATED':
      return [
        {
          eventName: 'order:created',
          rooms: orderRooms(payload, context.cafeAccountId),
          payload,
        },
      ];
    case 'CAFE_ORDER_STATUS_CHANGED':
      return [
        {
          eventName: 'order:updated',
          rooms: orderRooms(payload, context.cafeAccountId),
          payload,
        },
      ];
    case 'CAFE_WALLET_BALANCE_CHANGED': {
      if (context.cafeAccountId === undefined || context.cafeAccountId === null) return [];
      return [
        {
          eventName: 'wallet:updated',
          rooms: [cafeAccountRoom(context.cafeAccountId)],
          payload,
        },
      ];
    }
    case 'POINT_CHARGE_REQUEST_CREATED':
      return [{ eventName: 'pointCharge:created', rooms: [KEEPER_CAFE_ROOM], payload }];
    case 'POINT_CHARGE_REQUEST_STATUS_CHANGED':
    case 'POINT_DIRECT_CHARGE_COMPLETED': {
      const cafeAccountId =
        context.cafeAccountId ?? readBigIntId(payload.cafeAccountId ?? payload.cafe_account_id);
      if (cafeAccountId === null) return [];
      return [
        {
          eventName: 'pointCharge:updated',
          rooms: [cafeAccountRoom(cafeAccountId)],
          payload,
        },
      ];
    }
    case 'CAFE_CATALOG_CHANGED':
      return [{ eventName: 'menu:updated', rooms: [KIOSK_BROADCAST_ROOM], payload }];
    default:
      return [];
  }
}

function cashRooms(payload: Record<string, unknown>): string[] {
  const rooms = [KEEPER_CAFE_ROOM];
  const clientId = payload.clientId ?? payload.client_id ?? payload.client_key;
  if (typeof clientId === 'string') {
    try {
      rooms.push(kioskRoom(clientId));
    } catch {
      // 잘못된 clientId는 keeper만.
    }
  }
  return rooms;
}

function orderRooms(
  payload: Record<string, unknown>,
  cafeAccountId: bigint | null | undefined,
): string[] {
  const rooms = [KEEPER_CAFE_ROOM];
  const accountId =
    cafeAccountId ?? readBigIntId(payload.cafeAccountId ?? payload.cafe_account_id);
  if (accountId !== null) rooms.push(cafeAccountRoom(accountId));
  return rooms;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function readBigIntId(value: unknown): bigint | null {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null;
  try {
    return BigInt(value);
  } catch {
    return null;
  }
}
