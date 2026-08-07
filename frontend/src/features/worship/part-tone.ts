/**
 * 편성 파트 이름 → 도메인 칩 톤 클래스.
 * 색은 domain.css 토큰만 쓴다.
 */

const PART_TONES: Record<string, string> = {
  인도: 'border-[color:var(--part-lead-border)] bg-[color:var(--part-lead-bg)] text-[color:var(--part-lead-text)]',
  기타: 'border-[color:var(--part-guitar-border)] bg-[color:var(--part-guitar-bg)] text-[color:var(--part-guitar-text)]',
  키보드: 'border-[color:var(--part-keys-border)] bg-[color:var(--part-keys-bg)] text-[color:var(--part-keys-text)]',
  드럼: 'border-[color:var(--part-drums-border)] bg-[color:var(--part-drums-bg)] text-[color:var(--part-drums-text)]',
  소프라노:
    'border-[color:var(--part-voice-border)] bg-[color:var(--part-voice-bg)] text-[color:var(--part-voice-text)]',
  알토: 'border-[color:var(--part-keys-border)] bg-[color:var(--part-keys-bg)] text-[color:var(--part-keys-text)]',
  테너: 'border-[color:var(--part-guitar-border)] bg-[color:var(--part-guitar-bg)] text-[color:var(--part-guitar-text)]',
  베이스: 'border-[color:var(--part-drums-border)] bg-[color:var(--part-drums-bg)] text-[color:var(--part-drums-text)]',
  지휘: 'border-[color:var(--part-lead-border)] bg-[color:var(--part-lead-bg)] text-[color:var(--part-lead-text)]',
  반주: 'border-[color:var(--part-keys-border)] bg-[color:var(--part-keys-bg)] text-[color:var(--part-keys-text)]',
};

const FALLBACK =
  'border-area-worship/45 bg-area-worship-chip text-area-worship-text';

export function partToneClass(part: string): string {
  return PART_TONES[part.trim()] ?? FALLBACK;
}
