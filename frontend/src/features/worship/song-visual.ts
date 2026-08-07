/** 문자열 → 0–4 톤 인덱스 (같은 입력은 항상 같은 색). */
export function hashToneIndex(value: string, buckets = 5): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash % buckets;
}

/** 곡 제목 → 이니셜 마크 톤 클래스 접미사 */
export function songMarkTone(title: string): 0 | 1 | 2 | 3 | 4 {
  return hashToneIndex(title.trim() || '?') as 0 | 1 | 2 | 3 | 4;
}

/** 태그 → 칩 톤 */
export function songChipTone(tag: string): 0 | 1 | 2 | 3 | 4 {
  return hashToneIndex(tag.trim() || 'tag') as 0 | 1 | 2 | 3 | 4;
}

const PART_TONES = [
  'lead',
  'vocal',
  'guitar',
  'keys',
  'bass',
  'drums',
  'default',
] as const;

export type WorshipPartTone = (typeof PART_TONES)[number];

/** 파트명 → 배경 토큰 톤 (편성 칩). */
export function partTone(part: string): WorshipPartTone {
  const p = part.trim().toLowerCase();
  if (/리드|lead|워십\s*리더|worship\s*leader/.test(p)) return 'lead';
  if (/보컬|vocal|소프라노|알토|테너|베이스\s*성|합창|성가/.test(p)) return 'vocal';
  if (/기타|guitar|일렉|어쿠스틱/.test(p)) return 'guitar';
  if (/키|건반|piano|keys|키보드/.test(p)) return 'keys';
  if (/베이스|bass/.test(p)) return 'bass';
  if (/드럼|drum|퍼커션|percussion/.test(p)) return 'drums';
  return 'default';
}

export function partToneClass(part: string): string {
  return `bg-worship-part-${partTone(part)}`;
}
