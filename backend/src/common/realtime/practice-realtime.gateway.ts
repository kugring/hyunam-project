import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { PracticeAnnotationType, type Prisma } from '@prisma/client';
import { Server, Socket } from 'socket.io';

import {
  PracticeAnnotationService,
  type PracticeAnnotationRecord,
  type PracticeAnnotationShape,
} from '@/worship/practice';

import {
  REALTIME_SOCKET_PRINCIPAL,
  type RealtimePrincipal,
} from './realtime-principal';
import {
  RealtimeRoomAccessError,
  RealtimeRoomAccessService,
} from './realtime-room-access.service';
import { practiceRoom } from './realtime-rooms';

type AuthedSocket = Socket & {
  data: {
    [REALTIME_SOCKET_PRINCIPAL]?: RealtimePrincipal | null;
  };
};

@WebSocketGateway({
  cors: { origin: true, credentials: true },
})
export class PracticeRealtimeGateway {
  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly realtimeRoomAccessService: RealtimeRoomAccessService,
    private readonly practiceAnnotationService: PracticeAnnotationService,
  ) {}

  @SubscribeMessage('practice:join')
  async join(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: unknown,
  ) {
    try {
      const practiceRoomId = readId(body, 'practice_room_id');
      const principal = client.data[REALTIME_SOCKET_PRINCIPAL] ?? null;
      const room = await this.realtimeRoomAccessService.authorizePracticeRoomId(
        principal,
        practiceRoomId,
      );
      await client.join(room);
      const userId = principal?.kind === 'user' ? principal.userId.toString(10) : null;
      const payload = { practice_room_id: practiceRoomId.toString(10), user_id: userId };
      client.to(room).emit('practice:joined', payload);
      return { ok: true, data: payload };
    } catch (error) {
      return { ok: false, error: toError(error) };
    }
  }

  @SubscribeMessage('practice:leave')
  async leave(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: unknown,
  ) {
    try {
      const practiceRoomId = readId(body, 'practice_room_id');
      const room = practiceRoom(practiceRoomId);
      const principal = client.data[REALTIME_SOCKET_PRINCIPAL] ?? null;
      const userId = principal?.kind === 'user' ? principal.userId.toString(10) : null;
      await client.leave(room);
      client.to(room).emit('practice:leave', {
        practice_room_id: practiceRoomId.toString(10),
        user_id: userId,
      });
      return { ok: true, data: { practice_room_id: practiceRoomId.toString(10) } };
    } catch (error) {
      return { ok: false, error: toError(error) };
    }
  }

  @SubscribeMessage('practice:presence')
  relayPresence(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: unknown,
  ) {
    return this.relayVolatile(client, body, 'practice:presence');
  }

  @SubscribeMessage('practice:cursor')
  relayCursor(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: unknown,
  ) {
    return this.relayVolatile(client, body, 'practice:cursor');
  }

  @SubscribeMessage('practice:strokeDraft')
  relayStrokeDraft(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: unknown,
  ) {
    return this.relayVolatile(client, body, 'practice:strokeDraft');
  }

  @SubscribeMessage('practice:annotationCreate')
  async createAnnotation(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: unknown,
  ) {
    try {
      const principal = requireUser(client);
      const practiceRoomId = readId(body, 'practice_room_id');
      await this.realtimeRoomAccessService.authorizePracticeRoomId(principal, practiceRoomId);
      const record = await this.practiceAnnotationService.create({
        actorUserId: principal.userId,
        practiceItemVersionId: readId(body, 'practice_item_version_id'),
        pageNumber: readInt(body, 'page_number'),
        color: readString(body, 'color'),
        shape: readShape(body),
      });
      const payload = toAnnotationPayload(record, practiceRoomId);
      this.server.to(practiceRoom(practiceRoomId)).emit('practice:annotationCreated', payload);
      return { ok: true, data: payload };
    } catch (error) {
      return { ok: false, error: toError(error) };
    }
  }

  @SubscribeMessage('practice:annotationUpdate')
  async updateAnnotation(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: unknown,
  ) {
    try {
      const principal = requireUser(client);
      const practiceRoomId = readId(body, 'practice_room_id');
      await this.realtimeRoomAccessService.authorizePracticeRoomId(principal, practiceRoomId);
      const record = await this.practiceAnnotationService.update({
        actorUserId: principal.userId,
        annotationId: readId(body, 'annotation_id'),
        pageNumber: optionalInt(body, 'page_number'),
        color: optionalString(body, 'color'),
        shape: hasShape(body) ? readShape(body) : undefined,
      });
      const payload = toAnnotationPayload(record, practiceRoomId);
      this.server.to(practiceRoom(practiceRoomId)).emit('practice:annotationUpdated', payload);
      return { ok: true, data: payload };
    } catch (error) {
      return { ok: false, error: toError(error) };
    }
  }

  @SubscribeMessage('practice:annotationDelete')
  async deleteAnnotation(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: unknown,
  ) {
    try {
      const principal = requireUser(client);
      const practiceRoomId = readId(body, 'practice_room_id');
      const annotationId = readId(body, 'annotation_id');
      await this.realtimeRoomAccessService.authorizePracticeRoomId(principal, practiceRoomId);
      await this.practiceAnnotationService.remove({
        actorUserId: principal.userId,
        annotationId,
      });
      const payload = {
        practice_room_id: practiceRoomId.toString(10),
        annotation_id: annotationId.toString(10),
      };
      this.server.to(practiceRoom(practiceRoomId)).emit('practice:annotationDeleted', payload);
      return { ok: true, data: payload };
    } catch (error) {
      return { ok: false, error: toError(error) };
    }
  }

  private relayVolatile(
    client: AuthedSocket,
    body: unknown,
    eventName: string,
  ): { ok: true } | { ok: false; error: { code: string; message: string } } {
    try {
      const practiceRoomId = readId(body, 'practice_room_id');
      const room = practiceRoom(practiceRoomId);
      if (!client.rooms.has(room)) {
        throw new RealtimeRoomAccessError(
          'REALTIME_ROOM_FORBIDDEN',
          '연습방에 참가한 뒤 보낼 수 있습니다.',
        );
      }
      const principal = client.data[REALTIME_SOCKET_PRINCIPAL] ?? null;
      const userId = principal?.kind === 'user' ? principal.userId.toString(10) : null;
      client.to(room).emit(eventName, {
        ...(typeof body === 'object' && body !== null ? body : {}),
        user_id: userId,
      });
      return { ok: true };
    } catch (error) {
      return { ok: false, error: toError(error) };
    }
  }
}

function requireUser(client: AuthedSocket): Extract<RealtimePrincipal, { kind: 'user' }> {
  const principal = client.data[REALTIME_SOCKET_PRINCIPAL] ?? null;
  if (principal === null || principal.kind !== 'user') {
    throw new RealtimeRoomAccessError('REALTIME_AUTH_INVALID', 'JWT 사용자 인증이 필요합니다.');
  }
  return principal;
}

function readId(body: unknown, field: string): bigint {
  const value = readField(body, field);
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    throw new RealtimeRoomAccessError('REALTIME_INPUT_INVALID', `${field}가 필요합니다.`);
  }
  return BigInt(value);
}

function readInt(body: unknown, field: string): number {
  const value = readField(body, field);
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new RealtimeRoomAccessError('REALTIME_INPUT_INVALID', `${field}가 필요합니다.`);
  }
  return value;
}

function optionalInt(body: unknown, field: string): number | undefined {
  const value = readField(body, field);
  if (value === undefined || value === null) return undefined;
  return readInt(body, field);
}

function readString(body: unknown, field: string): string {
  const value = readField(body, field);
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new RealtimeRoomAccessError('REALTIME_INPUT_INVALID', `${field}가 필요합니다.`);
  }
  return value;
}

function optionalString(body: unknown, field: string): string | undefined {
  const value = readField(body, field);
  if (value === undefined || value === null) return undefined;
  return readString(body, field);
}

function readField(body: unknown, field: string): unknown {
  if (body === null || typeof body !== 'object') {
    throw new RealtimeRoomAccessError('REALTIME_INPUT_INVALID', '본문이 필요합니다.');
  }
  return (body as Record<string, unknown>)[field];
}

function hasShape(body: unknown): boolean {
  if (body === null || typeof body !== 'object') return false;
  const record = body as Record<string, unknown>;
  return (
    record.annotation_type !== undefined ||
    record.path !== undefined ||
    record.x !== undefined ||
    record.y !== undefined ||
    record.text !== undefined
  );
}

function readShape(body: unknown): PracticeAnnotationShape {
  const type = readField(body, 'annotation_type');
  if (type === PracticeAnnotationType.STROKE) {
    const path = readField(body, 'path');
    if (path === undefined) {
      throw new RealtimeRoomAccessError('REALTIME_INPUT_INVALID', 'STROKE path가 필요합니다.');
    }
    return {
      annotationType: PracticeAnnotationType.STROKE,
      path: path as Prisma.InputJsonValue,
    };
  }
  if (type === PracticeAnnotationType.NOTE) {
    return {
      annotationType: PracticeAnnotationType.NOTE,
      x: readInt(body, 'x'),
      y: readInt(body, 'y'),
      text: readString(body, 'text'),
    };
  }
  throw new RealtimeRoomAccessError('REALTIME_INPUT_INVALID', 'annotation_type이 필요합니다.');
}

function toAnnotationPayload(record: PracticeAnnotationRecord, practiceRoomId: bigint) {
  return {
    practice_room_id: practiceRoomId.toString(10),
    annotation_id: record.id.toString(10),
    practice_item_version_id: record.practiceItemVersionId.toString(10),
    page_number: record.pageNumber,
    annotation_type: record.annotationType,
    author_user_id: record.authorUserId.toString(10),
    color: record.color,
  };
}

function toError(error: unknown): { code: string; message: string } {
  if (error instanceof RealtimeRoomAccessError) {
    return { code: error.code, message: error.message };
  }
  if (error instanceof Error && 'code' in error && typeof (error as { code: unknown }).code === 'string') {
    return {
      code: (error as { code: string }).code,
      message: error.message,
    };
  }
  return {
    code: 'REALTIME_INTERNAL',
    message: error instanceof Error ? error.message : '실시간 요청을 처리할 수 없습니다.',
  };
}
