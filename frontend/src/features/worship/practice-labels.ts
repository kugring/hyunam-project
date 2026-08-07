import type { PracticeVersionSource } from '@/features/worship/practice-fixtures';

/** PracticeVersionSource → 사용자용 한국어 라벨 */
export function practiceVersionSourceLabel(source: PracticeVersionSource): string {
  switch (source) {
    case 'SETLIST_SNAPSHOT':
      return '콘티 스냅샷';
    case 'PREVIOUS_PRACTICE':
      return '이전 연습';
    case 'SETLIST_SYNC':
      return '콘티 반영';
    case 'MANUAL_EDIT':
      return '직접 수정';
    default:
      return source;
  }
}

export type PracticeSongStatusFlags = {
  has_source_change: boolean;
  missing_from_setlist: boolean;
  newly_added: boolean;
  scoreMissing: boolean;
  versionNumber: number;
};

/** 곡 목록 보조 문구 — 사람 말 */
export function practiceSongStatusLine(flags: PracticeSongStatusFlags): string {
  const parts: string[] = [`버전 ${flags.versionNumber}`];
  if (flags.scoreMissing) parts.push('악보 없음');
  if (flags.newly_added) parts.push('새로 추가됨');
  if (flags.missing_from_setlist) parts.push('콘티에서 빠짐');
  if (flags.has_source_change) parts.push('콘티가 바뀜');
  return parts.join(' · ');
}
