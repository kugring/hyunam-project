import type { PrismaService } from '@/common/database';
import { REALTIME_SOCKET_PRINCIPAL, type RealtimeRoomAccessService } from '@/common/realtime';

import type { PracticeAnnotationService } from './practice-annotation.service';
import type { PracticeCommentService } from './practice-comment.service';
import { PracticeGateway } from './practice.gateway';

function socket(id: string, userId: bigint | null) {
  return {
    id,
    data: {
      [REALTIME_SOCKET_PRINCIPAL]:
        userId === null ? null : { kind: 'user' as const, userId, sessionId: 1n },
    } as Record<string, unknown>,
    join: jest.fn().mockResolvedValue(undefined),
    leave: jest.fn().mockResolvedValue(undefined),
    to: jest.fn().mockReturnValue({ emit: jest.fn() }),
  };
}

function harness(options: { allow?: boolean } = {}) {
  const emit = jest.fn();
  const sockets = new Map<string, unknown>();
  const server = {
    to: jest.fn().mockReturnValue({ emit }),
    sockets: { sockets },
  };

  const prisma = {
    user: { findFirst: jest.fn().mockResolvedValue({ name: '임재혁' }) },
  } as unknown as PrismaService;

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

  const gateway = new PracticeGateway(prisma, roomAccess, annotationService, commentService);
  gateway.server = server as never;
  return { gateway, server, emit, sockets, commentService, annotationService };
}

describe('PracticeGateway', () => {
  beforeEach(() => jest.clearAllMocks());

  it('참가하면 현재 명단을 돌려주고 방에는 갱신을 알린다', async () => {
    const { gateway } = harness();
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
    const { gateway } = harness();

    await gateway.join(socket('s1', 41n) as never, { practice_room_id: '301' });
    const second = await gateway.join(socket('s2', 41n) as never, { practice_room_id: '301' });

    expect(second).toMatchObject({
      ok: true,
      data: { participants: [{ user_id: '41', name: '임재혁' }] },
    });
  });

  it('한 기기를 닫아도 다른 기기가 남아 있으면 나갔다고 알리지 않는다', async () => {
    const { gateway, sockets, emit } = harness();
    const tablet = socket('s1', 41n);
    const laptop = socket('s2', 41n);
    sockets.set('s1', tablet);
    sockets.set('s2', laptop);

    await gateway.join(tablet as never, { practice_room_id: '301' });
    await gateway.join(laptop as never, { practice_room_id: '301' });
    emit.mockClear();

    gateway.handleDisconnect(tablet as never);

    expect(emit).not.toHaveBeenCalled();
  });

  it('마지막 기기가 끊기면 명단에서 빠진 걸 알린다', async () => {
    const { gateway, sockets, emit } = harness();
    const only = socket('s1', 41n);
    sockets.set('s1', only);

    await gateway.join(only as never, { practice_room_id: '301' });
    emit.mockClear();

    gateway.handleDisconnect(only as never);

    expect(emit).toHaveBeenCalledWith('practice:presence', {
      room: 'practice:301',
      participants: [],
    });
  });

  it('참가하지 않은 방에는 발행하지 못한다', async () => {
    const { gateway, commentService } = harness();
    const client = socket('s1', 41n);

    const result = await gateway.createComment(client as never, {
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
    const { gateway, server, emit } = harness();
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

  it('로그인하지 않은 소켓은 연습방에 못 들어온다', async () => {
    const { gateway } = harness();

    const result = await gateway.join(socket('s1', null) as never, { practice_room_id: '301' });

    expect(result).toMatchObject({ ok: false, error: { code: 'REALTIME_ROOM_FORBIDDEN' } });
  });

  it('practice_room_id가 없으면 거절한다', async () => {
    const { gateway } = harness();

    const result = await gateway.join(socket('s1', 41n) as never, {});

    expect(result).toMatchObject({ ok: false, error: { code: 'REALTIME_ROOM_UNKNOWN' } });
  });
});
