import type { Announcements, ScreenReaderInstructions } from '@dnd-kit/core';
import { isLibraryDragData, isSetlistDragData, type DragItemData } from '@/components/dnd/types';

function itemTitle(data: unknown): string {
  if (isSetlistDragData(data) || isLibraryDragData(data)) return data.title;
  return '항목';
}

function positionLabel(index: number | undefined): string {
  if (index == null || index < 0) return '목록';
  return `${index + 1}번째 위치`;
}

/**
 * dnd-kit 스크린리더 안내 — 한국어.
 * 실제 읽는 문장이어야 하므로 템플릿 영어를 남기지 않는다.
 */
export function createKoreanDndAnnouncements(options: {
  /** 콘티 항목 id 순서 — 위치 안내용 */
  getSetlistIds: () => string[];
  /** 드래그 시작 시점 순서 — 종료 안내의 from/to 계산용 */
  getDragStartIds?: () => string[];
  /** over id → 삽입 인덱스(0-based). 없으면 null */
  resolveInsertIndex?: (overId: string | number | null | undefined) => number | null;
}): Announcements {
  return {
    onDragStart({ active }) {
      const title = itemTitle(active.data.current);
      const data = active.data.current as DragItemData | undefined;
      if (data?.type === 'library') {
        return `「${title}」 곡을 집었습니다. 콘티의 원하는 위치로 옮긴 뒤 놓으세요.`;
      }
      return `「${title}」 곡을 집었습니다. 위아래 화살표로 순서를 바꾸고, 스페이스 또는 엔터로 놓으세요. 제거 영역에 놓으면 빼낼 수 있습니다.`;
    },
    onDragOver({ active, over }) {
      if (!over) return undefined;
      // 집기 직후 같은 칸 위면 시작 안내를 덮지 않는다
      if (String(active.id) === String(over.id)) return undefined;
      const title = itemTitle(active.data.current);
      if (String(over.id) === 'dnd-remove-zone') {
        return `「${title}」 — 제거 영역 위입니다. 놓으면 콘티에서 빠집니다.`;
      }
      const insert =
        options.resolveInsertIndex?.(over.id) ??
        (() => {
          const ids = options.getSetlistIds();
          const idx = ids.indexOf(String(over.id));
          return idx >= 0 ? idx : null;
        })();
      if (insert == null) return `「${title}」 — 드롭 가능한 영역 위입니다.`;
      return `「${title}」 — ${positionLabel(insert)}로 이동할 수 있습니다.`;
    },
    onDragEnd({ active, over }) {
      const title = itemTitle(active.data.current);
      if (!over) return `「${title}」 놓기를 취소했습니다.`;
      if (String(over.id) === 'dnd-remove-zone') {
        return `「${title}」 곡을 콘티에서 뺐습니다. 되돌리려면 알림의 되돌리기를 누르세요.`;
      }
      const ids = (options.getDragStartIds?.() ?? options.getSetlistIds()).slice();
      const data = active.data.current;
      if (isLibraryDragData(data)) {
        const insert = options.resolveInsertIndex?.(over.id);
        return `「${title}」 곡을 ${positionLabel(insert ?? ids.length)}에 넣었습니다.`;
      }
      const from = ids.indexOf(String(active.id));
      const to = ids.indexOf(String(over.id));
      if (from >= 0 && to >= 0) {
        return `「${title}」 곡을 ${positionLabel(to)}로 옮겼습니다.`;
      }
      return `「${title}」 곡을 놓았습니다.`;
    },
    onDragCancel({ active }) {
      return `「${itemTitle(active.data.current)}」 이동을 취소했습니다.`;
    },
  };
}

export const koreanScreenReaderInstructions: ScreenReaderInstructions = {
  draggable: `
드래그 핸들에서 스페이스 또는 엔터로 곡을 집습니다.
집힌 뒤 화살표 키로 위치를 옮기고, 스페이스 또는 엔터로 놓습니다.
탈출 키로 취소합니다.
`,
};
