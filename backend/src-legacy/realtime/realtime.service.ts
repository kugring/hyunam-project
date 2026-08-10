import { Injectable } from '@nestjs/common';
import { RealtimeGateway } from './realtime.gateway';
import { RealtimeEvent, Room } from './realtime.events';

/**
 * 도메인 모듈이 실시간 브로드캐스트할 때 쓰는 얇은 헬퍼.
 * 게이트웨이를 직접 의존하지 않게 emit 표면만 노출한다.
 */
@Injectable()
export class RealtimeService {
  constructor(private readonly gateway: RealtimeGateway) {}

  private get server() {
    return this.gateway.server;
  }

  orderCreated(order: unknown): void {
    this.server.to(Room.keeper()).emit(RealtimeEvent.ORDER_CREATED, order);
  }

  orderUpdated(order: { user_id?: string } & Record<string, unknown>): void {
    this.server.to(Room.keeper()).emit(RealtimeEvent.ORDER_UPDATED, order);
    if (order.user_id) this.server.to(Room.user(order.user_id)).emit(RealtimeEvent.ORDER_UPDATED, order);
  }

  queueUpdated(orderId: string, queueAhead: number): void {
    this.server.emit(RealtimeEvent.QUEUE_UPDATED, { order_id: orderId, queue_ahead: queueAhead });
  }

  pointChargeRequested(charge: unknown): void {
    this.server.to(Room.keeper()).emit(RealtimeEvent.POINT_CHARGE_REQUESTED, charge);
  }

  pointChargeResolved(userId: string, payload: unknown): void {
    this.server.to(Room.user(userId)).emit(RealtimeEvent.POINT_CHARGE_RESOLVED, payload);
  }

  orderTts(payload: { order_id: string; text: string; audio_url?: string }): void {
    this.server.emit(RealtimeEvent.ORDER_TTS, payload);
  }

  menuUpdated(): void {
    this.server.emit(RealtimeEvent.MENU_UPDATED, { at: Date.now() });
  }
}
