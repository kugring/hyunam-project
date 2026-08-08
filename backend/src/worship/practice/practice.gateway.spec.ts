import type { PrismaService } from '@/common/database';
import { REALTIME_SOCKET_PRINCIPAL, type RealtimeRoomAccessService } from '@/common/realtime';
import type { PermissionGrantService } from '@/identity/auth';

import type { PracticeAnnotationService } from './practice-annotation.service';
import type { PracticeCommentService } from './practice-comment.service';
import { PracticeGateway } from './practice.gateway';

function harness(options: { allow?: boolean; leader?: boolean } = {}) {
  const emit = jest.fn();
  /**
   * 실제 room 멤버십. presence를 여기서 뽑으므로 `join`/`leave` mock이 이 목록을 건드린다 —
   * 게이트웨이가 별도 명단을 들고 있지 않다는 것 자체가 검증 대상이다.
   */
  const roomSockets: Array<{ data: Record<string, unknown> }> = [];

  const server = {
    to: jest.fn().mockReturnValue({ emit }),
    in: jest.fn().mockReturnValue({ fetchSockets: jest.fn(async () => [...roomSockets]) }),
  };

  const prisma = {
    user: { findFirst: jest.fn().mockResolvedValue({ name: '임재혁' }) },
    practiceRoom: {
      findFirst: jest.fn().mockResolvedValue({ setList: { worship_team_id: 31n } }),
    },
    worshipTeamMember: {
      findFirst: jest.fn().mockResolvedValue(options.leader === true ? { id: 1n } : null),
    },
  } as unknown as PrismaService;

  const grants = {
    hasOrganizationManagementGrant: jest.fn().mockResolvedValue(false),
  } as unknown as PermissionGrantService;

  const roomAccess = {
    authorizeJoin: jest.fn().mockImplementation((_p: unknown, room: string) => {
      if (options.allow === false) throw new Error('nope');
      return Promise.resolve(room);
    }),
  } as unknown as RealtimeRoomAccessService;

  const annotationService = {
    remove: jest.fn().mockResolvedValue(undefined),
  } as unknown as PracticeAnnotationService;

  const commentService = {
    create: jest.fn().mockResolvedValue({
      id: '601',
      practice_room_item_id: '311',
      author_user_id: '41',
      author_name: '임재혁',
      content: '인트로 8마디',
      created_at: '2026-08-08T00:00:00.000Z',
    }),
  } as unknown as PracticeCommentService;

  const gateway = new PracticeGateway(prisma, roomAccess, annotationService, commentService, grants);
  gateway.server = server as never;

  function socket(id: string, userId: bigint | null) {
    const relay = { emit: jest.fn() };
    const self = {
      id,
      relay,
      data: {
        [REALTIME_SOCKET_PRINCIPAL]:
          userId === null ? null : { kind: 'user' as const, userId, sessionId: 1n },
      } as Record<string, unknown>,
      join: jest.fn(async () => {
        roomSockets.push(self);
      }),
      leave: jest.fn(async () => {
        const index = roomSockets.indexOf(self);
        if (index >= 0) roomSockets.splice(index, 1);
      }),
      to: jest.fn().mockReturnValue(relay),
      /** 끊김: Socket.IO는 handleDisconnect 전에 room에서 뺀다. */
      drop: () => {
        const index = roomSockets.indexOf(self);
        if (index >= 0) roomSockets.splice(index, 1);
      },
    };
    return self;
  }

  return { gateway, server, emit, socket, commentService, annotationService };
}

describe('PracticeGateway', () => {
  beforeEach(() => jest.clearAllMocks());

  it('참가하면 현재 명단을 돌려주고 방에는 갱신을 알린다', async () => {
    const { gateway, socket } = harness();
    const client = socket('s1', 41n);

    const result = await gateway.join(client as never, { practice_room_id: '301' });

    expect(result).toEqual({
      ok: true,
      data: { room: 'practice:301', participants: [{ user_id: '41', name: '임재혁' }] },
    });
    expect(client.join).toHaveBeenCalledWith('practice:301');
    // 자기 자신은 응답으로 받으므로 broadcast는 나머지에게만 간다.
    expect(client.to).toHaveBeenCalledWith('practice:301');
  });

  it('같은 사람이 두 기기로 들어오면 명단에 한 번만 뜬다', async () => {
    const { gateway, socket } = harness();

    await gateway.join(socket('s1', 41n) as never, { practice_room_id: '301' });
    const second = await gateway.join(socket('s2', 41n) as never, { practice_room_id: '301' });

    expect(second).toMatchObject({
      ok: true,
      data: { participants: [{ user_id: '41', name: '임재혁' }] },
    });
  });

  it('서로 다른 사람은 각자 명단에 뜬다', async () => {
    const { gateway, socket } = harness();

    await gateway.join(socket('s1', 41n) as never, { practice_room_id: '301' });
    const second = await gateway.join(socket('s2', 22n) as never, { practice_room_id: '301' });

    expect((second as { data: { participants: unknown[] } }).data.participants).toHaveLength(2);
  });

  it('한 기기를 닫아도 다른 기기가 남아 있으면 명단에서 빠지지 않는다', async () => {
    const { gateway, socket, emit } = harness();
    const tablet = socket('s1', 41n);
    const laptop = socket('s2', 41n);
    await gateway.join(tablet as never, { practice_room_id: '301' });
    await gateway.join(laptop as never, { practice_room_id: '301' });
    emit.mockClear();

    tablet.drop();
    await gateway.handleDisconnect(tablet as never);

    expect(emit).toHaveBeenCalledWith('practice:presence', {
      room: 'practice:301',
      participants: [{ user_id: '41', name: '임재혁' }],
    });
  });

  it('마지막 기기가 끊기면 명단이 빈다', async () => {
    const { gateway, socket, emit } = harness();
    const only = socket('s1', 41n);
    await gateway.join(only as never, { practice_room_id: '301' });
    emit.mockClear();

    only.drop();
    await gateway.handleDisconnect(only as never);

    expect(emit).toHaveBeenCalledWith('practice:presence', {
      room: 'practice:301',
      participants: [],
    });
  });

  it('참가하지 않은 방에는 발행하지 못한다', async () => {
    const { gateway, socket, commentService } = harness();

    const result = await gateway.createComment(socket('s1', 41n) as never, {
      practice_room_id: '301',
      practice_room_item_id: '311',
      content: '안녕',
    });

    expect(result).toEqual({
      ok: false,
      error: { code: 'REALTIME_ROOM_FORBIDDEN', message: '연습방에 먼저 참가해야 합니다.' },
    });
    expect(commentService.create).not.toHaveBeenCalled();
  });

  it('나눔은 저장한 뒤에 발행한다', async () => {
    const { gateway, socket, server, emit } = harness();
    const client = socket('s1', 41n);
    await gateway.join(client as never, { practice_room_id: '301' });
    emit.mockClear();

    const result = await gateway.createComment(client as never, {
      practice_room_id: '301',
      practice_room_item_id: '311',
      content: '인트로 8마디',
    });

    expect(result).toEqual({ ok: true, data: { id: '601' } });
    expect(server.to).toHaveBeenCalledWith('practice:301');
    expect(emit).toHaveBeenCalledWith(
      'practice:commentCreated',
      expect.objectContaining({ id: '601', content: '인트로 8마디' }),
    );
  });

  it('인도자가 아니면 남의 화면을 넘기지 못한다', async () => {
    const { gateway, socket } = harness({ leader: false });
    const client = socket('s1', 41n);
    await gateway.join(client as never, { practice_room_id: '301' });

    const result = await gateway.follow(client as never, {
      practice_room_id: '301',
      practice_room_item_id: '311',
    });

    expect(result).toMatchObject({
      ok: false,
      error: { code: 'REALTIME_ROOM_FORBIDDEN', message: '인도자만 화면을 넘길 수 있습니다.' },
    });
  });

  it('인도자가 넘기면 나머지 화면에만 알린다', async () => {
    const { gateway, socket } = harness({ leader: true });
    const client = socket('s1', 41n);
    await gateway.join(client as never, { practice_room_id: '301' });
    client.relay.emit.mockClear();

    const result = await gateway.follow(client as never, {
      practice_room_id: '301',
      practice_room_item_id: '311',
    });

    expect(result).toEqual({ ok: true, data: { practice_room_item_id: '311' } });
    // 보낸 사람 화면은 이미 그 곡이라 되돌려 보내지 않는다.
    expect(client.relay.emit).toHaveBeenCalledWith('practice:followed', {
      practice_room_item_id: '311',
    });
  });

  it('커서는 보낸 사람을 뺀 방에만 흘린다', async () => {
    const { gateway, socket } = harness();
    const client = socket('s1', 41n);
    await gateway.join(client as never, { practice_room_id: '301' });
    client.relay.emit.mockClear();

    gateway.cursor(client as never, {
      practice_room_id: '301',
      practice_room_item_id: '311',
      x: 0.4,
      y: 0.8,
    });

    expect(client.relay.emit).toHaveBeenCalledWith('practice:cursor', {
      user_id: '41',
      practice_room_item_id: '311',
      x: 0.4,
      y: 0.8,
    });
  });

  it('악보 밖 좌표는 버린다 — 오류를 돌려주지 않고 조용히 흘린다', async () => {
    const { gateway, socket } = harness();
    const client = socket('s1', 41n);
    await gateway.join(client as never, { practice_room_id: '301' });
    client.relay.emit.mockClear();

    gateway.cursor(client as never, {
      practice_room_id: '301',
      practice_room_item_id: '311',
      x: 1.5,
      y: 0.5,
    });

    expect(client.relay.emit).not.toHaveBeenCalled();
  });

  it('참가하지 않은 방에는 커서도 못 흘린다', () => {
    const { gateway, socket } = harness();
    const client = socket('s1', 41n);

    gateway.cursor(client as never, {
      practice_room_id: '301',
      practice_room_item_id: '311',
      x: 0.1,
      y: 0.1,
    });

    expect(client.relay.emit).not.toHaveBeenCalled();
  });

  it('그리는 중 선은 길이를 잘라 흘린다', async () => {
    const { gateway, socket } = harness();
    const client = socket('s1', 41n);
    await gateway.join(client as never, { practice_room_id: '301' });
    client.relay.emit.mockClear();

    gateway.strokeDraft(client as never, {
      practice_room_id: '301',
      practice_room_item_id: '311',
      color: 'var(--worship-pen-red)',
      points: Array.from({ length: 500 }, (_, index) => ({ x: index / 500, y: 0.5 })),
    });

    const payload = client.relay.emit.mock.calls[0][1] as { points: unknown[] };
    expect(payload.points).toHaveLength(400);
  });

  it('로그인하지 않은 소켓은 연습방에 못 들어온다', async () => {
    const { gateway, socket } = harness();

    const result = await gateway.join(socket('s1', null) as never, { practice_room_id: '301' });

    expect(result).toMatchObject({ ok: false, error: { code: 'REALTIME_ROOM_FORBIDDEN' } });
  });

  it('practice_room_id가 없으면 거절한다', async () => {
    const { gateway, socket } = harness();

    const result = await gateway.join(socket('s1', 41n) as never, {});

    expect(result).toMatchObject({ ok: false, error: { code: 'REALTIME_ROOM_UNKNOWN' } });
  });
});
