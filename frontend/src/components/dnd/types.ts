/** 디자인 비종속 DnD 식별·데이터 계약 */

export const REMOVE_ZONE_ID = 'dnd-remove-zone' as const;
export const SETLIST_DROPPABLE_ID = 'dnd-setlist' as const;

export type DndSourceType = 'setlist' | 'library';

export type SetlistDragData = {
  type: 'setlist';
  itemId: string;
  title: string;
};

export type LibraryDragData = {
  type: 'library';
  songId: string;
  title: string;
  /** 연주 키 기본값 — Praise 추가 body에만 씀 */
  defaultKey: string | null;
};

export type DragItemData = SetlistDragData | LibraryDragData;

export function isSetlistDragData(data: unknown): data is SetlistDragData {
  return (
    typeof data === 'object' &&
    data != null &&
    (data as { type?: string }).type === 'setlist' &&
    typeof (data as { itemId?: unknown }).itemId === 'string'
  );
}

export function isLibraryDragData(data: unknown): data is LibraryDragData {
  return (
    typeof data === 'object' &&
    data != null &&
    (data as { type?: string }).type === 'library' &&
    typeof (data as { songId?: unknown }).songId === 'string'
  );
}

export function libraryDragId(songId: string): string {
  return `library:${songId}`;
}

export function parseLibraryDragId(id: string): string | null {
  return id.startsWith('library:') ? id.slice('library:'.length) : null;
}
