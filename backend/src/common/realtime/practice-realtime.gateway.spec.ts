import { PracticeAnnotationType } from '@prisma/client';

import { PracticeRealtimeGateway } from './practice-realtime.gateway';
import { REALTIME_SOCKET_PRINCIPAL } from './realtime-principal';
import type { RealtimeRoomAccessService } from './realtime-room-access.service';
import type { PracticeAnnotationService } from '@/worship/practice';

describe('PracticeRealtimeGateway', () => {
  it('practice:join은 권한 검사 후 room에 들어가 joined를 보낸다', async () => {
    const authorizePracticeRoomId = jest.fn().mockResolvedValue('practice:9');
    const to = jest.fn().mockReturnValue({ emit: jest.fn() });
    const join = jest.fn();
    const gateway = new PracticeRealtimeGateway(
      { authorizePracticeRoomId } as unknown as RealtimeRoomAccessService,
      {} as PracticeAnnotationService,
    );
    const client = {
      data: {
        [REALTIME_SOCKET_PRINCIPAL]: { kind: 'user', userId: 11n, sessionId: 22n },
      },
      join,
      to,
    } as never;

    await expect(
      gateway.join(client, { practice_room_id: '9' }),
    ).resolves.toEqual({
      ok: true,
      data: { practice_room_id: '9', user_id: '11' },
    });
    expect(join).toHaveBeenCalledWith('practice:9');
    expect(to).toHaveBeenCalledWith('practice:9');
  });

  it('annotationCreate는 서비스 호출 후 broadcast', async () => {
    const create = jest.fn().mockResolvedValue({
      id: 3n,
      practiceItemVersionId: 8n,
      pageNumber: 1,
      annotationType: PracticeAnnotationType.NOTE,
      authorUserId: 11n,
      color: '#000',
      deletedAt: null,
    });
    const authorizePracticeRoomId = jest.fn().mockResolvedValue('practice:9');
    const emit = jest.fn();
    const gateway = new PracticeRealtimeGateway(
      { authorizePracticeRoomId } as unknown as RealtimeRoomAccessService,
      { create } as unknown as PracticeAnnotationService,
    );
    gateway.server = { to: jest.fn().mockReturnValue({ emit }) } as never;
    const client = {
      data: {
        [REALTIME_SOCKET_PRINCIPAL]: { kind: 'user', userId: 11n, sessionId: 22n },
      },
    } as never;

    await expect(
      gateway.createAnnotation(client, {
        practice_room_id: '9',
        practice_item_version_id: '8',
        page_number: 1,
        color: '#000',
        annotation_type: PracticeAnnotationType.NOTE,
        x: 1,
        y: 2,
        text: '메모',
      }),
    ).resolves.toMatchObject({ ok: true });
    expect(create).toHaveBeenCalled();
    expect(emit).toHaveBeenCalledWith(
      'practice:annotationCreated',
      expect.objectContaining({ annotation_id: '3' }),
    );
  });
});
