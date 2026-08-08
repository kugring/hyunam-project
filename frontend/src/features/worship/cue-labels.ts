import type { Cue, TrackStep } from '@/lib/api/resources/worship';

export const MOMENT_LABELS: Record<string, string> = {
  SPEECH: '멘트',
  PRAYER: '기도',
  SHARING: '나눔',
  SCRIPTURE: '말씀',
  SECTION: '구역',
  FREE: '자유',
};

export const EXIT_LABELS: Record<string, string> = {
  STOP: '끝맺음',
  SEGUE: '이어가기',
  FADE: '잦아들며',
  MODULATE: '키 전환',
  FREE: '자유',
};

export const PART_LABELS: Record<string, string> = {
  INTRO: '인트로',
  A: 'A',
  B: 'B',
  C: 'C',
  D: 'D',
  BRIDGE: '브릿지',
  INTERLUDE: '간주',
  OUTRO: '아웃트로',
  FREE: '자유',
};

/** 진행표 한 줄을 `B ×2`처럼 읽는다. Part가 없으면 자유 입력 label을 쓴다. */
export function formatTrackStep(step: TrackStep): string {
  const name =
    step.part_code === null
      ? (step.label ?? '')
      : (PART_LABELS[step.part_code] ?? step.part_code);
  return step.repeat_count > 1 ? `${name} ×${step.repeat_count}` : name;
}

/** 목록에서 한 칸을 뭐라고 부를지. 곡이면 곡 제목, 멘트면 종류+본문 앞머리다. */
export function cueTitle(cue: Cue): string {
  if (cue.kind === 'TRACK') return cue.song_title ?? '(곡 미정)';
  const kind = cue.moment_type === null ? '순서' : (MOMENT_LABELS[cue.moment_type] ?? '순서');
  return cue.content === null ? kind : `${kind} — ${cue.content}`;
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null) return '미정';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s === 0 ? `${m}분` : `${m}분 ${s}초`;
}

/**
 * `moment_type=SECTION`을 경계로 구역을 나눈다.
 * 세트를 쪼개지 않고도 "도입 → 절정 → 결단"을 눈으로 나눌 수 있다(재설계 §4.8).
 */
export function splitBySection(cues: Cue[]): Array<{ title: string | null; cues: Cue[] }> {
  const groups: Array<{ title: string | null; cues: Cue[] }> = [];
  let current: { title: string | null; cues: Cue[] } = { title: null, cues: [] };

  for (const cue of cues) {
    if (cue.kind === 'MOMENT' && cue.moment_type === 'SECTION') {
      if (current.cues.length > 0 || current.title !== null) groups.push(current);
      current = { title: cue.content ?? '구역', cues: [] };
      continue;
    }
    current.cues.push(cue);
  }
  if (current.cues.length > 0 || current.title !== null) groups.push(current);
  return groups;
}

/** 구역별 소요시간 합계. `null`은 합에서 빼되 개수를 따로 센다. */
export function sumDuration(cues: Cue[]): { seconds: number; unknown: number } {
  return {
    seconds: cues.reduce((sum, cue) => sum + (cue.duration_seconds ?? 0), 0),
    unknown: cues.filter((cue) => cue.duration_seconds === null).length,
  };
}
