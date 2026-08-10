import { formatDuration, splitBySection, sumDuration } from '@/features/worship/cue-labels';
import type { Cue } from '@/lib/api/resources/worship';
import { cn } from '@/lib/utils';

/** 소요시간을 모르는 Cue가 차지할 최소 폭. 0으로 두면 목록에서 사라진다. */
const UNKNOWN_WEIGHT = 90;

/**
 * 콘티 타임바 — 이번 예배가 **어떤 모양인지**를 한 줄로 보여준다.
 *
 * 콘티에는 도입 → 절정 → 결단 구조가 있고(워십디자인 §3.2), 그 경계가 `SECTION` Cue다.
 * 목록으로 보면 스크롤해야 알 수 있는 걸 여기서는 눈으로 잡는다 — 어디가 길고,
 * 말씀이 어디쯤이고, 전체가 몇 분인지.
 *
 * 폭은 소요시간에 비례한다. **모르는 시간은 0이 아니라 최소 폭 + 빗금**이다 —
 * 0으로 두면 목록에서 사라져 "안 넣은 곡"과 구분되지 않고, 꽉 채우면 총 시간을
 * 실제보다 길게 읽게 된다.
 */
export function SetlistTimebar({ cues, className }: { cues: Cue[]; className?: string }) {
  if (cues.length === 0) return null;

  const groups = splitBySection(cues);
  const total = sumDuration(cues);
  const weightOf = (cue: Cue) => cue.duration_seconds ?? UNKNOWN_WEIGHT;
  const grandWeight = cues.reduce((sum, cue) => sum + weightOf(cue), 0);

  return (
    <figure className={cn('flex flex-col gap-1.5', className)}>
      <figcaption className="flex items-baseline justify-between gap-3 text-xs">
        <span className="text-muted-foreground">순서</span>
        <span className="tabular-nums">
          {formatDuration(total.seconds)}
          {total.unknown > 0 && (
            <span className="ml-1 text-muted-foreground">· {total.unknown}곡 미정</span>
          )}
        </span>
      </figcaption>

      <div className="flex h-8 w-full gap-px overflow-hidden rounded-md" role="img" aria-label={describe(groups, total)}>
        {groups.map((group, groupIndex) =>
          group.cues.map((cue) => {
            const isTrack = cue.kind === 'TRACK';
            return (
              <div
                key={cue.id}
                style={{ flexGrow: weightOf(cue), flexBasis: 0 }}
                title={`${cue.song_title ?? cue.content ?? '순서'} · ${formatDuration(cue.duration_seconds)}`}
                className={cn(
                  'min-w-1.5 first:rounded-l-md last:rounded-r-md',
                  /*
                   * 곡이 예배의 본체다. 멘트·기도는 그 사이를 잇는다 — 그 무게 차이를
                   * 색으로 말한다. 두 면을 비슷한 톤으로 두면 바가 한 덩어리로 보여
                   * "어디가 곡이고 어디가 멘트인지"라는 이 그래픽의 존재 이유가 사라진다.
                   */
                  isTrack ? 'bg-primary/80' : 'bg-muted',
                  // 시간 미정은 빗금. 자리는 차지하되 확정된 것과 다르게 보인다.
                  cue.duration_seconds === null &&
                    'bg-none bg-[repeating-linear-gradient(135deg,var(--color-primary)_0_5px,transparent_5px_10px)] opacity-70',
                  // 구역이 바뀌는 자리에 경계를 세운다.
                  groupIndex > 0 && group.cues[0]?.id === cue.id && 'ml-1',
                )}
              />
            );
          }),
        )}
      </div>

      {/* 구역 이름은 바 아래에 폭을 맞춰 둔다. 바만으로는 "여기가 말씀"을 알 수 없다. */}
      {groups.some((group) => group.title !== null) && (
        <ol className="flex w-full gap-1 text-[11px] text-muted-foreground">
          {groups.map((group, groupIndex) => {
            const weight = group.cues.reduce((sum, cue) => sum + weightOf(cue), 0);
            return (
              <li
                key={`${group.title ?? 'root'}-${groupIndex}`}
                style={{ flexGrow: weight, flexBasis: 0 }}
                className="truncate"
              >
                {group.title ?? '여는 순서'}
              </li>
            );
          })}
        </ol>
      )}
      <span className="sr-only">전체 {Math.round((grandWeight / 60) * 10) / 10}분 기준 비율</span>
    </figure>
  );
}

/** 그래픽이라 스크린리더에는 문장으로 준다. */
function describe(
  groups: Array<{ title: string | null; cues: Cue[] }>,
  total: { seconds: number; unknown: number },
): string {
  const parts = groups.map((group) => {
    const sum = sumDuration(group.cues);
    return `${group.title ?? '여는 순서'} ${group.cues.length}개 ${formatDuration(sum.seconds)}`;
  });
  return `콘티 순서: ${parts.join(', ')}. 전체 ${formatDuration(total.seconds)}${
    total.unknown > 0 ? `, 소요시간 미정 ${total.unknown}곡` : ''
  }`;
}
