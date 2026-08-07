/**
 * 태그 문자열 → 안정적인 semantic 톤 클래스.
 * 서버 색상 필드가 없으므로 해시로 배정한다(같은 태그는 항상 같은 색).
 * soft 단계보다 채도 높은 chip/border 조합을 쓴다.
 */
const TAG_TONES = [
  'border-info-border bg-info-bg text-info-text ring-1 ring-info-solid/25',
  'border-success-border bg-success-bg text-success-text ring-1 ring-success-solid/25',
  'border-warning-border bg-warning-bg text-warning-text ring-1 ring-warning-solid/30',
  'border-area-worship/50 bg-area-worship-chip text-area-worship-text shadow-key-glow',
  'border-destructive-border bg-destructive-bg text-destructive-text ring-1 ring-destructive/25',
  'border-[color:var(--part-voice-border)] bg-[color:var(--part-voice-bg)] text-[color:var(--part-voice-text)]',
] as const;

export function tagToneClass(tag: string): string {
  let hash = 0;
  for (let i = 0; i < tag.length; i += 1) {
    hash = (hash * 31 + tag.charCodeAt(i)) >>> 0;
  }
  return TAG_TONES[hash % TAG_TONES.length]!;
}
