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
import { PermissionGrantService } from '@/identity/auth';
import {
  practiceRoom as practiceRoomName,
  RealtimeRoomAccessError,
  RealtimeRoomAccessService,
  REALTIME_SOCKET_PRINCIPAL,
  type RealtimePrincipal,
} from '@/common/realtime';

import { isWorshipLeader } from '../teams/worship-leader';
import { PracticeAnnotationService } from './practice-annotation.service';
import { PracticeCommentService } from './practice-comment.service';
import { PracticeError } from './practice.errors';

type AuthedSocket = Socket & {
  data: {
    [REALTIME_SOCKET_PRINCIPAL]?: RealtimePrincipal | null;
    /** 이 소켓이 참가한 연습방. 발행 권한 검사에 쓴다. */
    practiceRooms?: string[];
    /** presence에 실을 사람. 다른 인스턴스에서도 읽어야 해서 data에 둔다. */
    practiceUser?: PracticePresenceEntry;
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

  constructor(
    private readonly prisma: PrismaService,
    private readonly roomAccess: RealtimeRoomAccessService,
    private readonly annotationService: PracticeAnnotationService,
    private readonly commentService: PracticeCommentService,
    private readonly permissionGrantService: PermissionGrantService,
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

      client.data.practiceUser = await this.describe(principal);
      client.data.practiceRooms = [...new Set([...(client.data.practiceRooms ?? []), room])];

      const participants = await this.participants(room);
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
      client.data.practiceRooms = (client.data.practiceRooms ?? []).filter(
        (joined: string) => joined !== room,
      );
      await this.announcePresence(room);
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

  /**
   * 인도자 화면 따라가기.
   *
   * 인도자가 곡을 넘기면 팔로우 중인 사람 화면도 같이 넘어간다 — 연습 중에 "지금 몇 번
   * 곡이요?"가 사라진다.
   *
   * **인도자만 보낼 수 있다.** 아무나 쏘면 남의 화면이 제멋대로 넘어간다. 상태는
   * 저장하지 않는다 — 방을 나갔다 오면 지금 곡을 다시 받으면 되고, 지난 이동 기록은
   * 아무도 궁금해하지 않는다.
   */
  @SubscribeMessage('practice:follow')
  async follow(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: unknown,
  ): Promise<Ok<{ practice_room_item_id: string }> | Fail> {
    try {
      const principal = requireUser(client);
      const room = requireJoinedRoom(client, body);
      const itemId = readId(body, 'practice_room_item_id');

      const leader = await this.isRoomLeader(principal.userId, readId(body, 'practice_room_id'));
      if (!leader) {
        throw new RealtimeRoomAccessError(
          'REALTIME_ROOM_FORBIDDEN',
          '인도자만 화면을 넘길 수 있습니다.',
        );
      }

      const payload = { practice_room_item_id: itemId.toString() };
      // 보낸 사람 화면은 이미 그 곡이다. 되돌려 보내면 한 번 더 렌더된다.
      client.to(room).emit('practice:followed', payload);
      return { ok: true, data: payload };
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

  /**
   * 끊긴 소켓이 있던 방마다 명단을 다시 알린다.
   *
   * `handleDisconnect` 시점에는 소켓이 이미 room에서 빠졌으므로 다시 세면 그대로 답이 된다.
   */
  async handleDisconnect(client: AuthedSocket): Promise<void> {
    for (const room of client.data.practiceRooms ?? []) {
      await this.announcePresence(room);
    }
  }

  private async announcePresence(room: string): Promise<void> {
    this.server.to(room).emit('practice:presence', {
      room,
      participants: await this.participants(room),
    });
  }

  /**
   * 지금 방에 있는 사람.
   *
   * 별도 명단을 들고 있지 않고 **room 멤버십에서 바로 뽑는다.** 메모리 맵을 병행하면
   * 인스턴스를 늘렸을 때 각자 자기가 본 사람만 알게 되고, 끊김·재접속으로 맵과 실제가
   * 어긋나면 유령이 남는다. `fetchSockets()`는 Redis adapter를 통해 다른 인스턴스의
   * 소켓까지 가져온다.
   *
   * **소켓이 아니라 사람 단위로 센다.** 같은 사람이 태블릿과 노트북으로 들어와도 한 번만
   * 뜨고, 한쪽 창을 닫아도 다른 소켓이 남아 있으면 명단에서 빠지지 않는다.
   */
  private async participants(room: string): Promise<PracticePresenceEntry[]> {
    const sockets = await this.server.in(room).fetchSockets();
    const byUser = new Map<string, PracticePresenceEntry>();
    for (const socket of sockets) {
      const entry = (socket.data as AuthedSocket['data']).practiceUser;
      if (entry !== undefined) byUser.set(entry.user_id, entry);
    }
    return [...byUser.values()];
  }

  private async isRoomLeader(userId: bigint, practiceRoomId: bigint): Promise<boolean> {
    const room = await this.prisma.practiceRoom.findFirst({
      where: { id: practiceRoomId, deleted_at: null },
      select: { setList: { select: { worship_team_id: true } } },
    });
    if (room === null) return false;
    return isWorshipLeader({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      userId,
      worshipTeamId: room.setList.worship_team_id,
    });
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
  if (client.data.practiceRooms?.includes(room) !== true) {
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
