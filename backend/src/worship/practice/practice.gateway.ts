import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  type OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

import { PrismaService } from '@/common/database';
import {
  practiceRoom as practiceRoomName,
  RealtimeRoomAccessError,
  RealtimeRoomAccessService,
  REALTIME_SOCKET_PRINCIPAL,
  type RealtimePrincipal,
} from '@/common/realtime';

import { PracticeAnnotationService } from './practice-annotation.service';
import { PracticeCommentService } from './practice-comment.service';
import { PracticeError } from './practice.errors';

type AuthedSocket = Socket & {
  data: {
    [REALTIME_SOCKET_PRINCIPAL]?: RealtimePrincipal | null;
    practiceRooms?: Set<string>;
  };
};

export interface PracticePresenceEntry {
  user_id: string;
  name: string | null;
}

type Ok<T> = { ok: true; data: T };
type Fail = { ok: false; error: { code: string; message: string } };

/**
 * 연습방 실시간.
 *
 * `RealtimeGateway`와 **같은 서버·같은 소켓**을 쓴다. Nest는 게이트웨이를 여러 개 둘 수
 * 있고 `client.data`가 공유되므로 handshake 인증은 그쪽이 이미 해 뒀다. 워십 서비스를
 * 쓰려고 `RealtimeModule`에 워십을 끌어오면 의존이 뒤엉키므로 여기 둔다.
 *
 * 저장은 HTTP와 **같은 서비스**를 쓴다. 규칙이 두 벌이 되면 한쪽만 고쳐지고, 들어온
 * 경로에 따라 권한이 달라지는 사고가 난다.
 */
@WebSocketGateway({ cors: { origin: true, credentials: true } })
export class PracticeGateway implements OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  /*
   * ponytail: presence를 프로세스 메모리에 둔다. 인스턴스를 늘리면 각자 자기가 본
   * 사람만 알게 되므로, 그때는 Redis adapter의 `fetchSockets()`로 바꾼다.
   * 연습방은 한 팀이 동시에 쓰는 화면이라 지금 규모에서는 이걸로 충분하다.
   */
  private readonly presence = new Map<string, Map<string, PracticePresenceEntry>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly roomAccess: RealtimeRoomAccessService,
    private readonly annotationService: PracticeAnnotationService,
    private readonly commentService: PracticeCommentService,
  ) {}

  @SubscribeMessage('practice:join')
  async join(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: unknown,
  ): Promise<Ok<{ room: string; participants: PracticePresenceEntry[] }> | Fail> {
    try {
      const practiceRoomId = readId(body, 'practice_room_id');
      const principal = client.data[REALTIME_SOCKET_PRINCIPAL] ?? null;
      const room = await this.roomAccess.authorizeJoin(principal, practiceRoomName(practiceRoomId));
      await client.join(room);

      const me = await this.describe(principal);
      const participants = this.addPresence(room, client, me);

      // 들어온 사람에게는 현재 명단 전부를, 나머지에게는 갱신된 명단을 보낸다.
      client.to(room).emit('practice:presence', { room, participants });
      return { ok: true, data: { room, participants } };
    } catch (error) {
      return { ok: false, error: toErrorPayload(error) };
    }
  }

  @SubscribeMessage('practice:leave')
  async leave(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: unknown,
  ): Promise<Ok<{ room: string }> | Fail> {
    try {
      const practiceRoomId = readId(body, 'practice_room_id');
      const room = practiceRoomName(practiceRoomId);
      await client.leave(room);
      this.dropPresence(room, client);
      return { ok: true, data: { room } };
    } catch (error) {
      return { ok: false, error: toErrorPayload(error) };
    }
  }

  /**
   * 나눔 작성.
   *
   * 저장하고 나서 발행한다. 먼저 발행하면 저장이 실패했을 때 방에 있는 사람에게만
   * 있는 유령 글이 남는다.
   */
  @SubscribeMessage('practice:commentCreate')
  async createComment(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: unknown,
  ): Promise<Ok<{ id: string }> | Fail> {
    try {
      const principal = requireUser(client);
      const itemId = readId(body, 'practice_room_item_id');
      const content = readString(body, 'content');
      const room = requireJoinedRoom(client, body);

      const created = await this.commentService.create({
        actorUserId: principal.userId,
        practiceRoomItemId: itemId,
        content,
      });
      this.server.to(room).emit('practice:commentCreated', created);
      return { ok: true, data: { id: created.id } };
    } catch (error) {
      return { ok: false, error: toErrorPayload(error) };
    }
  }

  @SubscribeMessage('practice:annotationDelete')
  async deleteAnnotation(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: unknown,
  ): Promise<Ok<{ id: string }> | Fail> {
    try {
      const principal = requireUser(client);
      const annotationId = readId(body, 'annotation_id');
      const room = requireJoinedRoom(client, body);

      await this.annotationService.remove(
        { actorUserId: principal.userId, annotationId },
        new Date(),
      );
      const id = annotationId.toString();
      this.server.to(room).emit('practice:annotationDeleted', { id });
      return { ok: true, data: { id } };
    } catch (error) {
      return { ok: false, error: toErrorPayload(error) };
    }
  }

  handleDisconnect(client: AuthedSocket): void {
    for (const room of client.data.practiceRooms ?? []) {
      this.dropPresence(room, client);
    }
  }

  private addPresence(
    room: string,
    client: AuthedSocket,
    entry: PracticePresenceEntry,
  ): PracticePresenceEntry[] {
    const joined = client.data.practiceRooms ?? new Set<string>();
    joined.add(room);
    client.data.practiceRooms = joined;

    const byUser = this.presence.get(room) ?? new Map<string, PracticePresenceEntry>();
    byUser.set(entry.user_id, entry);
    this.presence.set(room, byUser);
    return [...byUser.values()];
  }

  /**
   * 나갈 때 명단에서 뺀다.
   *
   * **같은 사람이 태블릿과 노트북으로 동시에 들어온 경우**를 위해 소켓이 아니라
   * 사람 단위로 센다. 남은 소켓이 있으면 명단에 그대로 둔다 — 한 창을 닫았다고
   * "나갔습니다"가 뜨면 안 된다.
   */
  private dropPresence(room: string, client: AuthedSocket): void {
    client.data.practiceRooms?.delete(room);
    const byUser = this.presence.get(room);
    if (byUser === undefined) return;

    const principal = client.data[REALTIME_SOCKET_PRINCIPAL] ?? null;
    if (principal === null || principal.kind !== 'user') return;
    const userId = principal.userId.toString();

    const stillHere = [...this.server.sockets.sockets.values()].some((socket) => {
      if (socket.id === client.id) return false;
      const other = socket as AuthedSocket;
      if (other.data.practiceRooms?.has(room) !== true) return false;
      const otherPrincipal = other.data[REALTIME_SOCKET_PRINCIPAL] ?? null;
      return otherPrincipal !== null &&
        otherPrincipal.kind === 'user' &&
        otherPrincipal.userId.toString() === userId;
    });
    if (stillHere) return;

    byUser.delete(userId);
    if (byUser.size === 0) this.presence.delete(room);
    this.server.to(room).emit('practice:presence', { room, participants: [...byUser.values()] });
  }

  private async describe(principal: RealtimePrincipal | null): Promise<PracticePresenceEntry> {
    if (principal === null || principal.kind !== 'user') {
      throw new RealtimeRoomAccessError('REALTIME_ROOM_FORBIDDEN', '연습방은 로그인이 필요합니다.');
    }
    const user = await this.prisma.user.findFirst({
      where: { id: principal.userId, deleted_at: null },
      select: { name: true },
    });
    return { user_id: principal.userId.toString(), name: user?.name ?? null };
  }
}

function requireUser(client: AuthedSocket): { userId: bigint } {
  const principal = client.data[REALTIME_SOCKET_PRINCIPAL] ?? null;
  if (principal === null || principal.kind !== 'user') {
    throw new RealtimeRoomAccessError('REALTIME_ROOM_FORBIDDEN', '연습방은 로그인이 필요합니다.');
  }
  return { userId: principal.userId };
}

/** `practice:join`으로 들어온 방에만 발행한다. 참가하지 않은 방에 쏘지 못하게 한다. */
function requireJoinedRoom(client: AuthedSocket, body: unknown): string {
  const room = practiceRoomName(readId(body, 'practice_room_id'));
  if (client.data.practiceRooms?.has(room) !== true) {
    throw new RealtimeRoomAccessError('REALTIME_ROOM_FORBIDDEN', '연습방에 먼저 참가해야 합니다.');
  }
  return room;
}

function readId(body: unknown, field: string): bigint {
  if (body === null || typeof body !== 'object') {
    throw new RealtimeRoomAccessError('REALTIME_ROOM_UNKNOWN', `${field}가 필요합니다.`);
  }
  const value = (body as Record<string, unknown>)[field];
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    throw new RealtimeRoomAccessError('REALTIME_ROOM_UNKNOWN', `${field}가 필요합니다.`);
  }
  return BigInt(value);
}

function readString(body: unknown, field: string): string {
  const value = (body as Record<string, unknown> | null)?.[field];
  if (typeof value !== 'string') {
    throw new RealtimeRoomAccessError('REALTIME_ROOM_UNKNOWN', `${field}가 필요합니다.`);
  }
  return value;
}

function toErrorPayload(error: unknown): { code: string; message: string } {
  if (error instanceof RealtimeRoomAccessError) return { code: error.code, message: error.message };
  if (error instanceof PracticeError) return { code: error.code, message: error.message };
  return { code: 'REALTIME_INTERNAL', message: '실시간 요청을 처리할 수 없습니다.' };
}
