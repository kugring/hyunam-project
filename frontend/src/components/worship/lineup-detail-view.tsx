import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  assignmentsForLineup,
  setlistForOrgDate,
  unassignedParts,
  type WorshipLineup,
  type WorshipOrg,
} from '@/features/worship/worship-fixtures';
import { partToneClass } from '@/features/worship/part-tone';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EntityMark } from '@/components/worship/entity-mark';
import { OrgSubNav } from '@/pages/worship/worship-layout';
import { cn } from '@/lib/utils';

type LineupDetailViewProps = {
  org: WorshipOrg;
  lineup: WorshipLineup;
  base: string;
  kind: 'praise' | 'choir';
  expectedParts: readonly string[];
  setlistPath: (setlistId: string) => string;
};

function groupByPart(
  assignments: { id: string; person: string; part: string }[],
  expected: readonly string[],
) {
  const order = new Map(expected.map((part, index) => [part, index]));
  const groups = new Map<string, typeof assignments>();
  for (const row of assignments) {
    const list = groups.get(row.part) ?? [];
    list.push(row);
    groups.set(row.part, list);
  }
  return [...groups.entries()].sort(([a], [b]) => {
    const ai = order.get(a) ?? 999;
    const bi = order.get(b) ?? 999;
    if (ai !== bi) return ai - bi;
    return a.localeCompare(b, 'ko');
  });
}

export function LineupDetailView({
  org,
  lineup,
  base,
  kind,
  expectedParts,
  setlistPath,
}: LineupDetailViewProps) {
  const assignments = assignmentsForLineup(lineup.id);
  const missing = unassignedParts(assignments, expectedParts);
  const linked = setlistForOrgDate(org.id, lineup.service_date);
  const groups = groupByPart(assignments, expectedParts);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <OrgSubNav base={base} kind={kind} />

      {/* 상태 배지는 페이지 헤더에만 — 여기선 배정·미배정만 */}
      <dl className="grid shrink-0 gap-0 overflow-hidden rounded-2xl bg-surface-item text-sm shadow-panel ring-1 ring-border/60 sm:grid-cols-2">
        <div className="flex flex-col gap-1 border-b border-border/80 px-4 py-3.5 sm:border-b-0 sm:border-r">
          <dt className="text-muted-foreground">배정 인원</dt>
          <dd className="text-2xl font-semibold tabular-nums tracking-tight">{assignments.length}명</dd>
        </div>
        <div className="flex flex-col gap-2 px-4 py-3.5">
          <dt className="text-muted-foreground">미배정 파트</dt>
          <dd>
            {missing.length === 0 ? (
              <p className="text-sm font-medium text-success-text">기대 파트가 모두 배정되었습니다</p>
            ) : (
              <ul className="flex flex-wrap gap-1.5" aria-label="비어 있는 파트">
                {missing.map((part) => (
                  <li key={part}>
                    <Badge variant="destructive">{part}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </dd>
        </div>
      </dl>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(16rem,0.75fr)] lg:items-start">
        <section className="flex min-w-0 flex-col gap-3" aria-labelledby="lineup-assignments-heading">
          <h2 id="lineup-assignments-heading" className="text-sm font-semibold tracking-tight">
            담당 배정
          </h2>
          {assignments.length === 0 ? (
            <div className="rounded-2xl bg-surface-item px-4 py-8 text-sm text-muted-foreground shadow-item ring-1 ring-border/60">
              아직 배정된 담당이 없습니다.
            </div>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {groups.map(([part, rows], groupIndex) =>
                rows.map((row, rowIndex) => (
                  <li
                    key={row.id}
                    className="worship-item worship-item-interactive animate-stagger-in flex items-center justify-between gap-3 rounded-xl px-3.5 py-3"
                    style={{ animationDelay: `${(groupIndex * 2 + rowIndex) * 50}ms` }}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <EntityMark label={row.person} className="size-9 rounded-xl" />
                      <span className="font-semibold tracking-tight">{row.person}</span>
                    </span>
                    <Badge
                      variant="neutral"
                      className={cn('border font-medium', partToneClass(part))}
                    >
                      {part}
                    </Badge>
                  </li>
                )),
              )}
            </ul>
          )}
        </section>

        <aside className="flex flex-col gap-4" aria-label="편성 부가 정보">
          <section className="rounded-2xl bg-surface-item p-4 shadow-panel ring-1 ring-border/60">
            <h2 className="text-sm font-semibold tracking-tight">리허설 메모</h2>
            {lineup.note?.trim() ? (
              <p className="mt-2 text-sm leading-relaxed text-foreground">{lineup.note}</p>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">메모가 없습니다.</p>
            )}
          </section>

          <section className="rounded-2xl bg-surface-item p-4 shadow-panel ring-1 ring-border/60">
            <h2 className="text-sm font-semibold tracking-tight">연결 콘티</h2>
            {!linked ? (
              <p className="mt-2 text-sm text-muted-foreground">같은 예배일의 콘티가 없습니다.</p>
            ) : (
              <div className="mt-2 flex flex-col gap-2">
                <p className="text-sm font-semibold tracking-tight">{linked.title}</p>
                <dl className="grid gap-1.5 text-sm text-muted-foreground">
                  {linked.theme?.trim() ? (
                    <div className="flex gap-2">
                      <dt className="shrink-0">주제</dt>
                      <dd className="text-foreground">{linked.theme}</dd>
                    </div>
                  ) : null}
                  {linked.scripture_reference?.trim() ? (
                    <div className="flex gap-2">
                      <dt className="shrink-0">본문</dt>
                      <dd className="text-foreground">{linked.scripture_reference}</dd>
                    </div>
                  ) : null}
                </dl>
                <Button asChild variant="outline" size="sm" className="mt-1 w-fit">
                  <Link to={setlistPath(linked.id)}>콘티 열기</Link>
                </Button>
              </div>
            )}
          </section>
        </aside>
      </div>

      <div className="flex-1" aria-hidden />

      <div className="sticky bottom-0 z-10 -mx-4 shrink-0 border-t border-border/60 bg-surface-item/95 px-4 py-3.5 shadow-dock backdrop-blur-sm lg:-mx-6 lg:px-6 xl:-mx-8 xl:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">변경 사항은 저장 후 반영됩니다.</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline">
              <Link to={`${base}/lineups`}>편성 목록</Link>
            </Button>
            <Button
              type="button"
              variant="worship"
              className="shadow-panel"
              onClick={() => toast.message('편성 저장은 P7에서 연결합니다.')}
            >
              저장
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
