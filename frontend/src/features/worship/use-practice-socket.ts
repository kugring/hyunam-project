import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { getApiConfig } from '@/lib/api/config';
import { getAccessToken } from '@/lib/auth/token-store';
import type { PracticeComment } from '@/lib/api/resources/worship';

export interface PracticeParticipant {
  user_id: string;
  name: string | null;
}

export interface PracticeSocketState {
  /** 지금 방에 들어와 있는 사람. 소켓이 없으면 빈 배열이다. */
  participants: PracticeParticipant[];
  connected: boolean;
  /** 인도자가 넘긴 곡을 방에 알린다. 인도자가 아니면 서버가 거절한다. */
  broadcastFollow: (practiceRoomItemId: string) => void;
}

/**
 * 연습방 실시간 연결.
 *
 * **fixture 모드이거나 로그인 전에는 붙지 않는다.** handshake가 access token을 요구하고,
 * 없으면 서버가 principal을 `null`로 두어 연습방 참가가 거절된다. 붙는 척하며 실패를
 * 숨기는 것보다 `connected: false`로 정직하게 두는 편이 낫다 — 화면이 "혼자 보는 중"을
 * 그대로 말할 수 있다.
 *
 * 나눔 **작성은 HTTP**다. 소켓에도 `practice:commentCreate`가 있지만 두 경로로 보내면
 * 저장 코드가 갈라진다. 소켓은 *남이 쓴 글*을 받아오는 데만 쓰고, 내가 쓴 글은 HTTP
 * 응답으로 이미 화면에 있으므로 id로 걸러 두 번 붙지 않게 한다.
 */
export function usePracticeSocket(
  practiceRoomId: string,
  onComment: (comment: PracticeComment) => void,
  onFollowed: (practiceRoomItemId: string) => void,
): PracticeSocketState {
  const [participants, setParticipants] = useState<PracticeParticipant[]>([]);
  const [connected, setConnected] = useState(false);
  // 콜백이 매 렌더 새로 와도 소켓을 다시 연결하지 않는다.
  const onCommentRef = useRef(onComment);
  onCommentRef.current = onComment;
  const onFollowedRef = useRef(onFollowed);
  onFollowedRef.current = onFollowed;
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const config = getApiConfig();
    const accessToken = getAccessToken();
    if (!config.live || config.baseUrl === '' || accessToken === null) return;

    const socket: Socket = io(config.baseUrl, {
      withCredentials: true,
      transports: ['websocket'],
      // handshake auth는 헤더가 아니라 payload다. 서버 `resolveHandshakeAuth`가 읽는다.
      auth: { access_token: accessToken },
    });

    socket.on('connect', () => {
      socket.emit(
        'practice:join',
        { practice_room_id: practiceRoomId },
        (response: { ok: boolean; data?: { participants: PracticeParticipant[] } }) => {
          if (response.ok && response.data !== undefined) {
            setParticipants(response.data.participants);
            setConnected(true);
          }
        },
      );
    });

    socket.on('practice:presence', (payload: { participants: PracticeParticipant[] }) => {
      setParticipants(payload.participants);
    });

    socket.on('practice:commentCreated', (comment: PracticeComment) => {
      onCommentRef.current(comment);
    });

    socket.on('practice:followed', (payload: { practice_room_item_id: string }) => {
      onFollowedRef.current(payload.practice_room_item_id);
    });

    socket.on('disconnect', () => setConnected(false));
    socketRef.current = socket;

    return () => {
      socket.emit('practice:leave', { practice_room_id: practiceRoomId });
      socket.disconnect();
      socketRef.current = null;
    };
  }, [practiceRoomId]);

  const broadcastFollow = useCallback(
    (practiceRoomItemId: string) => {
      socketRef.current?.emit('practice:follow', {
        practice_room_id: practiceRoomId,
        practice_room_item_id: practiceRoomItemId,
      });
    },
    [practiceRoomId],
  );

  return { participants, connected, broadcastFollow };
}
