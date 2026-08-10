import { useCallback, useRef, useState } from 'react';
import { reorderCues, type Cue, type SetList } from '@/lib/api/resources/worship';

export type ReorderStatus = 'idle' | 'saving' | 'error';

/**
 * Cue 재배열.
 *
 * 순서 변경은 **일괄 재배열 한 번**으로만 보낸다. 개별 `sort_order` PATCH로 두 칸을
 * 맞바꾸면 중간 상태에서 활성 유일 제약이 터진다.
 *
 * 409 `WORSHIP_CONFLICT`는 **조용히 덮어쓰지 않는다.** 스냅샷으로 되돌리고
 * 최신을 다시 읽은 뒤 사용자에게 알린다 — 그 사이 남이 바꾼 걸 지워버리면 안 된다.
 */
export function useCueReorder(
  setList: SetList | null,
  onApplied: (next: SetList) => void,
) {
  const [status, setStatus] = useState<ReorderStatus>('idle');
  const [message, setMessage] = useState<string | null>(null);
  /** 화면에 읽어 줄 안내. 드래그가 아니라 키보드로 옮길 때 특히 중요하다. */
  const [announcement, setAnnouncement] = useState('');
  const snapshot = useRef<Cue[] | null>(null);

  const move = useCallback(
    async (cueId: string, direction: -1 | 1) => {
      if (setList === null) return;
      const cues = setList.cues;
      const from = cues.findIndex((cue) => cue.id === cueId);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= cues.length) return;

      const next = [...cues];
      const [moved] = next.splice(from, 1);
      if (moved === undefined) return;
      next.splice(to, 0, moved);

      snapshot.current = cues;
      onApplied({ ...setList, cues: next.map((cue, i) => ({ ...cue, sort_order: i + 1 })) });
      setAnnouncement(`${to + 1}번으로 옮겼습니다. 전체 ${next.length}개.`);
      setStatus('saving');
      setMessage(null);

      try {
        const response = await reorderCues(setList.id, {
          ordered_ids: next.map((cue) => cue.id),
          expected_item_count: cues.length,
        });
        onApplied(response.data);
        setStatus('idle');
      } catch (error) {
        // 낙관적 갱신을 되돌린다. 실패한 순서를 화면에 남기면 다음 요청이 또 어긋난다.
        if (snapshot.current !== null) onApplied({ ...setList, cues: snapshot.current });
        setStatus('error');
        const text =
          error instanceof Error && error.message.includes('WORSHIP_CONFLICT')
            ? '그 사이 콘티가 바뀌었습니다. 최신을 다시 불러오세요.'
            : '순서를 저장하지 못했습니다.';
        setMessage(text);
        setAnnouncement(text);
      }
    },
    [setList, onApplied],
  );

  return { move, status, message, announcement };
}
