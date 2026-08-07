import {
  CHOIR_ASSIGNMENTS,
  LINEUPS,
  PRAISE_ASSIGNMENTS,
  type WorshipAssignment,
} from '@/features/worship/worship-fixtures';

type SetlistLineupReadonlyProps = {
  kind: 'praise' | 'choir';
  orgId: string;
  serviceDate: string;
  /** false면 하단 안내 문구를 렌더하지 않는다(패널 푸터로 분리할 때). */
  showEditHint?: boolean;
};

/**
 * 담당(편성)은 Lineup 소속이다. 콘티 워크스페이스에서는 읽기 전용으로만 보여 준다.
 * lineup REST 연동은 DEFER — 현재는 같은 팀·예배일의 fixture를 매칭한다.
 */
export function SetlistLineupReadonly({
  kind,
  orgId,
  serviceDate,
  showEditHint = true,
}: SetlistLineupReadonlyProps) {
  const lineup = LINEUPS.find((row) => row.org_id === orgId && row.service_date === serviceDate);
  const assignments: WorshipAssignment[] =
    kind === 'praise' ? PRAISE_ASSIGNMENTS : CHOIR_ASSIGNMENTS;

  return (
    <section className="flex flex-col gap-2" aria-label="담당 편성">
      <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">담당</h3>
      {!lineup ? (
        <p className="text-sm text-muted-foreground">같은 예배일의 편성이 없습니다.</p>
      ) : (
        <>
          <p className="text-sm">
            <span className="font-medium">{lineup.title}</span>
            <span className="text-muted-foreground">
              {' '}
              · {lineup.status === 'CONFIRMED' ? '확정' : '초안'}
            </span>
          </p>
          <ul className="divide-y divide-border border-y border-border">
            {assignments.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="font-medium">{row.person}</span>
                <span className="text-muted-foreground">{row.part}</span>
              </li>
            ))}
          </ul>
          {showEditHint ? (
            <p className="text-xs text-muted-foreground">편성 수정은 편성 화면에서 합니다.</p>
          ) : null}
        </>
      )}
    </section>
  );
}
