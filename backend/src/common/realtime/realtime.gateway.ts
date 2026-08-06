import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

import { RealtimeAuthError, RealtimeAuthService } from './realtime-auth.service';
import { RealtimeEmitter } from './realtime-emitter';
import {
  REALTIME_SOCKET_PRINCIPAL,
  type RealtimePrincipal,
} from './realtime-principal';
import {
  RealtimeRoomAccessError,
  RealtimeRoomAccessService,
} from './realtime-room-access.service';

type AuthedSocket = Socket & {
  data: {
    [REALTIME_SOCKET_PRINCIPAL]?: RealtimePrincipal | null;
  };
};

@WebSocketGateway({
  cors: { origin: true, credentials: true },
})
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection {
  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly realtimeAuthService: RealtimeAuthService,
    private readonly realtimeRoomAccessService: RealtimeRoomAccessService,
    private readonly realtimeEmitter: RealtimeEmitter,
  ) {}

  afterInit(server: Server): void {
    this.realtimeEmitter.setServer(server);
  }

  async handleConnection(client: AuthedSocket): Promise<void> {
    try {
      const principal = await this.realtimeAuthService.resolveHandshakeAuth(
        client.handshake.auth,
      );
      client.data[REALTIME_SOCKET_PRINCIPAL] = principal;
    } catch (error) {
      client.emit('realtime:error', toErrorPayload(error));
      client.disconnect(true);
    }
  }

  @SubscribeMessage('kiosk:issue')
  issueKiosk(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: unknown,
  ): { ok: true; data: { kiosk_token: string; client_key: string; expires_at: string } } | {
    ok: false;
    error: { code: string; message: string };
  } {
    try {
      const clientKey = readClientKey(body);
      const { issued, principal } = this.realtimeAuthService.issueKioskSession(clientKey);
      // 발급 직후 재연결 없이 room 참가할 수 있게 principal을 붙인다.
      client.data[REALTIME_SOCKET_PRINCIPAL] = principal;
      return { ok: true, data: issued };
    } catch (error) {
      return { ok: false, error: toErrorPayload(error) };
    }
  }

  @SubscribeMessage('room:join')
  async joinRoom(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: unknown,
  ): Promise<
    | { ok: true; data: { room: string } }
    | { ok: false; error: { code: string; message: string } }
  > {
    try {
      const room = readRoom(body);
      const principal = client.data[REALTIME_SOCKET_PRINCIPAL] ?? null;
      const authorized = await this.realtimeRoomAccessService.authorizeJoin(
        principal,
        room,
      );
      await client.join(authorized);
      return { ok: true, data: { room: authorized } };
    } catch (error) {
      return { ok: false, error: toErrorPayload(error) };
    }
  }

  @SubscribeMessage('room:leave')
  async leaveRoom(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: unknown,
  ): Promise<
    | { ok: true; data: { room: string } }
    | { ok: false; error: { code: string; message: string } }
  > {
    try {
      const room = readRoom(body);
      await client.leave(room);
      return { ok: true, data: { room } };
    } catch (error) {
      return { ok: false, error: toErrorPayload(error) };
    }
  }
}

function readClientKey(body: unknown): string {
  if (body === null || typeof body !== 'object') {
    throw new RealtimeAuthError('REALTIME_AUTH_INVALID', 'client_key가 필요합니다.');
  }
  const value = (body as Record<string, unknown>).client_key;
  if (typeof value !== 'string') {
    throw new RealtimeAuthError('REALTIME_AUTH_INVALID', 'client_key가 필요합니다.');
  }
  return value;
}

function readRoom(body: unknown): string {
  if (body === null || typeof body !== 'object') {
    throw new RealtimeRoomAccessError('REALTIME_ROOM_UNKNOWN', 'room이 필요합니다.');
  }
  const value = (body as Record<string, unknown>).room;
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new RealtimeRoomAccessError('REALTIME_ROOM_UNKNOWN', 'room이 필요합니다.');
  }
  return value;
}

function toErrorPayload(error: unknown): { code: string; message: string } {
  if (error instanceof RealtimeAuthError || error instanceof RealtimeRoomAccessError) {
    return { code: error.code, message: error.message };
  }
  return { code: 'REALTIME_INTERNAL', message: '실시간 요청을 처리할 수 없습니다.' };
}
