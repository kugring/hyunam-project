import { Injectable, Logger } from '@nestjs/common';
import { CafeOrderStatus } from '@prisma/client';

import { PrismaService } from '@/common/database';
import type { ClaimedOutboxEvent, OutboxPublisher } from '@/common/outbox';
import { TtsCallService } from '@/jraum/tts';

import { mapCafeOutboxEvent } from './cafe-outbox-event-map';
import { createRealtimeEvent } from './realtime-event';
import { RealtimeEmitter } from './realtime-emitter';
import { KEEPER_CAFE_ROOM } from './realtime-rooms';

@Injectable()
export class SocketIoOutboxPublisher implements OutboxPublisher {
  private readonly logger = new Logger(SocketIoOutboxPublisher.name);

  constructor(
    private readonly emitter: RealtimeEmitter,
    private readonly prisma: PrismaService,
    private readonly ttsCallService: TtsCallService,
  ) {}

  async publish(event: ClaimedOutboxEvent): Promise<void> {
    const cafeAccountId = await this.resolveCafeAccountId(event);
    const emissions = mapCafeOutboxEvent(event, { cafeAccountId });

    for (const emission of emissions) {
      const envelope = createRealtimeEvent({
        outboxEventId: event.outboxEventId,
        occurredAt: event.occurredAt,
        payload: emission.payload,
      });
      this.emitter.emitToRooms(emission.rooms, emission.eventName, envelope);
    }

    if (event.eventType === 'CAFE_ORDER_STATUS_CHANGED') {
      await this.publishTtsIfCompleted(event);
    }
  }

  private async publishTtsIfCompleted(event: ClaimedOutboxEvent): Promise<void> {
    const payload =
      event.payload !== null && typeof event.payload === 'object' && !Array.isArray(event.payload)
        ? (event.payload as Record<string, unknown>)
        : {};
    if (payload.toStatus !== CafeOrderStatus.COMPLETED) return;
    const orderId = readBigIntId(payload.orderId);
    if (orderId === null) return;

    try {
      const resolution = await this.ttsCallService.resolveCall(orderId);
      if (!resolution.enabled) return;
      const envelope = createRealtimeEvent({
        outboxEventId: event.outboxEventId,
        occurredAt: event.occurredAt,
        payload: resolution.payload,
      });
      this.emitter.emitToRooms([KEEPER_CAFE_ROOM], 'tts:call', envelope);
    } catch (error) {
      const name = error instanceof Error ? error.name : 'UnknownError';
      this.logger.warn(`tts:call 생략: order ${orderId.toString(10)} (${name})`);
    }
  }

  private async resolveCafeAccountId(event: ClaimedOutboxEvent): Promise<bigint | null> {
    if (event.eventType === 'CAFE_WALLET_BALANCE_CHANGED') {
      const wallet = await this.prisma.cafeWallet.findFirst({
        where: { id: event.aggregateId, deleted_at: null },
        select: { cafe_account_id: true },
      });
      return wallet?.cafe_account_id ?? null;
    }

    if (
      event.eventType === 'CAFE_ORDER_CREATED' ||
      event.eventType === 'CAFE_ORDER_STATUS_CHANGED'
    ) {
      const order = await this.prisma.cafeOrder.findFirst({
        where: { id: event.aggregateId, deleted_at: null },
        select: { cafe_account_id: true },
      });
      return order?.cafe_account_id ?? null;
    }

    const payload =
      event.payload !== null && typeof event.payload === 'object' && !Array.isArray(event.payload)
        ? (event.payload as Record<string, unknown>)
        : {};
    return readBigIntId(payload.cafeAccountId ?? payload.cafe_account_id);
  }
}

function readBigIntId(value: unknown): bigint | null {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null;
  try {
    return BigInt(value);
  } catch {
    return null;
  }
}
