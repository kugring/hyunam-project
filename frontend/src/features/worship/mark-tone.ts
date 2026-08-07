/**
 * 라벨 해시 → 이니셜 마크 그라디언트 톤 (0–4).
 * 같은 문자열은 항상 같은 톤.
 */

export function markToneIndex(label: string): 0 | 1 | 2 | 3 | 4 {
  let hash = 0;
  for (let i = 0; i < label.length; i += 1) {
    hash = (hash * 33 + label.charCodeAt(i)) >>> 0;
  }
  return (hash % 5) as 0 | 1 | 2 | 3 | 4;
}

const MARK_TONE_CLASS = [
  'mark-tone-0',
  'mark-tone-1',
  'mark-tone-2',
  'mark-tone-3',
  'mark-tone-4',
] as const;

export function markToneClass(label: string): string {
  return MARK_TONE_CLASS[markToneIndex(label)]!;
}
