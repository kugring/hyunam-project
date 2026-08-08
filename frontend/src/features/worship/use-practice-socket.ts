import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { getApiConfig } from '@/lib/api/config';
import type { PracticeComment } from '@/lib/api/resources/worship';

export interface PracticeParticipant {
  user_id: string;
  name: string | null;
}

export interface PracticeSocketState {
  /** 지금 방에 들어와 있는 사람. 소켓이 없으면 빈 배열이다. */
  participants: PracticeParticipant[];
  connected: boolean;
}

/**
 * 연습방 실시간 연결.
 *
 * **fixture 모드에서는 붙지 않는다.** handshake 인증이 JWT를 요구하는데 토큰 배선은
 * P7 인증 연동에 있다. 붙는 척하며 실패를 숨기는 것보다 `connected: false`로
 * 정직하게 두는 편이 낫다 — 화면이 "혼자 보는 중"을 그대로 말할 수 있다.
 *
 * 나눔 **작성은 HTTP**다. 소켓에도 `practice:commentCreate`가 있지만 두 경로로 보내면
 * 저장 코드가 갈라진다. 소켓은 *남이 쓴 글*을 받아오는 데만 쓰고, 내가 쓴 글은 HTTP
 * 응답으로 이미 화면에 있으므로 id로 걸러 두 번 붙지 않게 한다.
 */
export function usePracticeSocket(
  practiceRoomId: string,
  onComment: (comment: PracticeComment) => void,
): PracticeSocketState {
  const [participants, setParticipants] = useState<PracticeParticipant[]>([]);
  const [connected, setConnected] = useState(false);
  // 콜백이 매 렌더 새로 와도 소켓을 다시 연결하지 않는다.
  const onCommentRef = useRef(onComment);
  onCommentRef.current = onComment;

  useEffect(() => {
    const config = getApiConfig();
    if (!config.live || config.baseUrl === '') return;

    const socket: Socket = io(config.baseUrl, {
      withCredentials: true,
      transports: ['websocket'],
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

    socket.on('disconnect', () => setConnected(false));

    return () => {
      socket.emit('practice:leave', { practice_room_id: practiceRoomId });
      socket.disconnect();
    };
  }, [practiceRoomId]);

  return { participants, connected };
}
