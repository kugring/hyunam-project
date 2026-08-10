import { forwardRef, Inject, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { randomUUID } from 'crypto';
import { Server, Socket } from 'socket.io';
import { JwtPayload } from '../auth/auth.types';
import { OrderItemDto } from '../orders/dto/post-point-order.dto';
import { OrdersService } from '../orders/orders.service';
import { CashSession, CashSessionService } from './cash-session.service';
import { RealtimeEvent, Room } from './realtime.events';

/**
 * 카페 전용 실시간 게이트웨이 (기술스펙 §5).
 * 연결 시 JWT로 room 조인. 현금 세션은 Redis(TTL).
 * 도메인 서비스는 RealtimeService의 emit 헬퍼를 통해 이 서버로 브로드캐스트한다.
 */
@WebSocketGateway({
  cors: {
    // 연결 시점에 CORS_ORIGINS를 평가(@nestjs/config가 process.env에 로드).
    origin: (requestOrigin: string | undefined, cb: (err: Error | null, allow: boolean) => void) => {
      const allowed = (process.env.CORS_ORIGINS ?? '').split(',').filter(Boolean);
      cb(null, allowed.length === 0 || !requestOrigin || allowed.includes(requestOrigin));
    },
    credentials: true,
  },
})
export class RealtimeGateway implements OnGatewayConnection {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwt: JwtService,
    private readonly cashSessions: CashSessionService,
    @Inject(forwardRef(() => OrdersService))
    private readonly orders: OrdersService,
  ) {}

  handleConnection(client: Socket): void {
    try {
      const token = (client.handshake.auth?.token as string) ?? '';
      const payload = this.jwt.verify<JwtPayload>(token);
      client.data.userId = payload.sub;
      client.data.role = payload.role;
      client.join(Room.user(payload.sub));
      if (payload.role === 'CAFE_KEEPER') client.join(Room.keeper());
      // 키오스크 세션 room (탭 단위)
      const kioskId = (client.handshake.query?.kioskId as string) ?? randomUUID();
      client.data.kioskId = kioskId;
      client.join(Room.kiosk(kioskId));
    } catch {
      // 토큰 없거나 무효 → 게스트/키오스크 임시 세션만
      const kioskId = randomUUID();
      client.data.kioskId = kioskId;
      client.join(Room.kiosk(kioskId));
    }
  }

  /**
   * 현금 결제 요청 — Order 미생성. 서버가 금액을 **재계산**(클라이언트 total 불신)해
   * Redis 세션에 라인 스냅샷 저장 후 keeper에 통지.
   */
  @SubscribeMessage(RealtimeEvent.CASH_REQUEST)
  async onCashRequest(
    @MessageBody() body: { user_id: string; call_name?: string; items: OrderItemDto[] },
  ): Promise<{ session_id: string; total_price: number } | { error: string }> {
    let computed;
    try {
      computed = await this.orders.computeOrder(body.user_id, body.items);
    } catch (e) {
      return { error: (e as Error).message };
    }
    const session: CashSession = {
      session_id: randomUUID(),
      user_id: body.user_id,
      call_name: body.call_name,
      total_price: computed.total,
      lines: computed.lines,
      created_at: Date.now(),
    };
    await this.cashSessions.create(session);
    this.server.to(Room.keeper()).emit(RealtimeEvent.CASH_WAITING, {
      session_id: session.session_id,
      total_price: session.total_price,
      call_name: session.call_name,
    });
    return { session_id: session.session_id, total_price: computed.total };
  }

  /** 카페지기 승인 — 세션 소비 후 Order 생성(task 17에서 OrdersService 연결) + TTS. */
  @SubscribeMessage(RealtimeEvent.CASH_CONFIRM)
  async onCashConfirm(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { session_id: string },
  ): Promise<{ ok: boolean; code?: string }> {
    if (!this.isKeeper(client)) return { ok: false, code: 'FORBIDDEN' };
    const session = await this.cashSessions.consume(body.session_id);
    if (!session) {
      // 없음/만료/중복 confirm
      return { ok: false, code: 'CASH_SESSION_INVALID' };
    }
    // 승인 시에만 Order(APPROVED, CASH) 생성 + TTS (결정 5B)
    await this.orders.createCashOrder({
      userId: session.user_id,
      callName: session.call_name,
      lines: session.lines,
      total: session.total_price,
    });
    this.server.to(Room.kiosk(session.session_id)).emit(RealtimeEvent.CASH_RESOLVED, {
      session_id: session.session_id,
      result: 'confirmed',
    });
    return { ok: true };
  }

  /** 카페지기 거절 — Order 없음. */
  @SubscribeMessage(RealtimeEvent.CASH_DECLINE)
  async onCashDecline(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { session_id: string },
  ): Promise<{ ok: boolean; code?: string }> {
    if (!this.isKeeper(client)) return { ok: false, code: 'FORBIDDEN' };
    const session = await this.cashSessions.consume(body.session_id);
    if (session) {
      this.server.to(Room.kiosk(session.session_id)).emit(RealtimeEvent.CASH_RESOLVED, {
        session_id: session.session_id,
        result: 'declined',
      });
    }
    return { ok: true };
  }

  private isKeeper(client: Socket): boolean {
    return client.data?.role === 'CAFE_KEEPER';
  }
}
