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

  /**
   * 포인터 위치·그리는 중인 선.
   *
   * **저장하지 않는다.** 다음 순간이면 무의미한 값이고, 남기면 연습 한 번에 수천 행이
   * 쌓인다. 완성된 선은 `practice:annotationCreate`가 따로 저장한다.
   *
   * 검증도 최소로 한다 — 참가한 방인지와 좌표가 0~1인지만 본다. 초당 수십 번 오는
   * 메시지에 DB 조회를 걸면 그게 곧 부하다.
   *
   * 응답(ack)을 돌려주지 않는다. 보낸 쪽은 이미 자기 화면에 그려 놨고, 왕복을 기다리면
   * 커서가 끊겨 보인다.
   */
  @SubscribeMessage('practice:cursor')
  cursor(@ConnectedSocket() client: AuthedSocket, @MessageBody() body: unknown): void {
    this.relayEphemeral(client, body, 'practice:cursor', (payload) => ({
      x: readUnit(payload, 'x'),
      y: readUnit(payload, 'y'),
    }));
  }

  @SubscribeMessage('practice:strokeDraft')
  strokeDraft(@ConnectedSocket() client: AuthedSocket, @MessageBody() body: unknown): void {
    this.relayEphemeral(client, body, 'practice:strokeDraft', (payload) => ({
      color: readString(payload, 'color').slice(0, 40),
      // 너무 긴 배열은 잘라 낸다. 한 스트로크가 화면을 넘어설 만큼 길 이유가 없다.
      points: readPoints(payload).slice(0, 400),
    }));
  }

  /** 휘발성 중계의 공통 뼈대. 보낸 사람을 뺀 방에만 그대로 흘린다. */
  private relayEphemeral(
    client: AuthedSocket,
    body: unknown,
    event: string,
    project: (payload: unknown) => Record<string, unknown>,
  ): void {
    try {
      const principal = client.data[REALTIME_SOCKET_PRINCIPAL] ?? null;
      if (principal === null || principal.kind !== 'user') return;
      const room = requireJoinedRoom(client, body);
      client.to(room).emit(event, {
        user_id: principal.userId.toString(),
        practice_room_item_id: readId(body, 'practice_room_item_id').toString(),
        ...project(body),
      });
    } catch {
      // 휘발성 메시지는 오류를 돌려주지 않는다. 흘리고 잊는다.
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

/** 정규화 좌표. 0~1 밖이면 악보 밖이라 버린다. */
function readUnit(body: unknown, field: string): number {
  const value = (body as Record<string, unknown> | null)?.[field];
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new RealtimeRoomAccessError('REALTIME_ROOM_UNKNOWN', `${field}가 올바르지 않습니다.`);
  }
  return value;
}

function readPoints(body: unknown): Array<{ x: number; y: number }> {
  const value = (body as Record<string, unknown> | null)?.points;
  if (!Array.isArray(value)) {
    throw new RealtimeRoomAccessError('REALTIME_ROOM_UNKNOWN', 'points가 필요합니다.');
  }
  return value
    .filter(
      (point): point is { x: number; y: number } =>
        typeof point === 'object' &&
        point !== null &&
        typeof (point as { x: unknown }).x === 'number' &&
        typeof (point as { y: unknown }).y === 'number',
    )
    .map((point) => ({ x: point.x, y: point.y }));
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
