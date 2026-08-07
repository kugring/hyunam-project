import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  EXPECTED_CHOIR_PARTS,
  EXPECTED_PRAISE_PARTS,
  formatServiceDate,
  groupAssignmentsByPart,
  setlistForOrgDate,
  type WorshipAssignment,
  type WorshipLineup,
  type WorshipOrg,
} from '@/features/worship/worship-fixtures';
import { partToneClass } from '@/features/worship/song-visual';
import { BackToOrg, OrgSubNav, StatusBadge, WorshipPage } from '@/pages/worship/worship-layout';
import { cn } from '@/lib/utils';

type LineupDetailViewProps = {
  kind: 'praise' | 'choir';
  org: WorshipOrg;
  lineup: WorshipLineup;
  assignments: WorshipAssignment[];
};

/**
 * 편성 상세 — LineupDto 필드(status·note·service_date·assignments)만 사용.
 * 액션 바는 콘텐츠 직후에 두고 sticky로 스크롤 시에도 유지한다.
 */
export function LineupDetailView({ kind, org, lineup, assignments }: LineupDetailViewProps) {
  const base = kind === 'praise' ? `/worship/praises/${org.id}` : `/worship/choirs/${org.id}`;
  const expected = kind === 'praise' ? EXPECTED_PRAISE_PARTS : EXPECTED_CHOIR_PARTS;
  const { groups, unassigned } = groupAssignmentsByPart(assignments, expected);
  const linkedSetlist = setlistForOrgDate(org.id, lineup.service_date);
  const setlistHref = linkedSetlist ? `${base}/setlists/${linkedSetlist.id}` : null;

  return (
    <div className="flex flex-col pb-0">
      <WorshipPage
        title={lineup.title}
        description={`${org.name} · ${formatServiceDate(lineup.service_date)}`}
        actions={<StatusBadge status={lineup.status} />}
      >
        <OrgSubNav base={base} kind={kind} />

        <section className="grid gap-3 sm:grid-cols-3" aria-label="편성 요약">
          <Stat label="상태" value={lineup.status === 'CONFIRMED' ? '확정' : '초안'} />
          <Stat
            label="배정"
            value={`${assignments.length}명 · ${kind === 'praise' ? '파트' : '성부'} ${groups.length}`}
          />
          <Stat
            label="미배정"
            value={unassigned.length === 0 ? '없음' : `${unassigned.length}개`}
          />
        </section>

        <section className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div className="flex flex-col gap-3">
            <InfoCard title="예배일">
              <p className="text-base font-semibold tabular-nums">
                {formatServiceDate(lineup.service_date)}
              </p>
            </InfoCard>
            <InfoCard title="연결 콘티">
              {linkedSetlist && setlistHref ? (
                <>
                  <p className="text-base font-semibold">{linkedSetlist.title}</p>
                  {linkedSetlist.theme ? (
                    <p className="mt-1 text-sm text-muted-foreground">
                      주제 · {linkedSetlist.theme}
                    </p>
                  ) : null}
                  {linkedSetlist.scripture_reference ? (
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      본문 · {linkedSetlist.scripture_reference}
                    </p>
                  ) : null}
                  <Button asChild variant="outline" size="sm" className="mt-3">
                    <Link to={setlistHref}>콘티 열기</Link>
                  </Button>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  같은 예배일의 콘티가 없습니다. 콘티는 별도로 만들 수 있습니다.
                </p>
              )}
            </InfoCard>
            {lineup.note ? (
              <InfoCard title="메모">
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                  {lineup.note}
                </p>
              </InfoCard>
            ) : (
              <InfoCard title="메모">
                <p className="text-sm text-muted-foreground">작성된 메모가 없습니다.</p>
              </InfoCard>
            )}
          </div>

          <section className="flex flex-col overflow-hidden rounded-xl border border-worship-item-border bg-worship-panel shadow-worship-item">
            <div className="flex items-center justify-between border-b border-border bg-worship-hero px-4 py-3">
              <h2 className="text-sm font-semibold">
                {kind === 'praise' ? '담당 배정' : '성부 배정'}
              </h2>
              <p className="text-xs text-muted-foreground">{assignments.length}명 · 파트별</p>
            </div>

            {groups.length === 0 ? (
              <p className="px-4 py-8 text-sm text-muted-foreground">아직 배정된 담당이 없습니다.</p>
            ) : (
              <ul className="divide-y divide-border">
                {groups.map((group) => (
                  <li
                    key={group.part}
                    className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-2 px-3 py-2 sm:grid-cols-[7rem_minmax(0,1fr)_auto]"
                  >
                    <span
                      className={cn(
                        'inline-flex w-fit items-center rounded-md px-2 py-0.5 text-xs font-semibold text-secondary-foreground',
                        'shadow-[inset_0_1px_0_0_var(--worship-highlight-inset)]',
                        partToneClass(group.part),
                      )}
                    >
                      {group.part}
                    </span>
                    <div className="flex min-w-0 flex-wrap gap-1">
                      {group.rows.map((row) => (
                        <span
                          key={row.id}
                          className="rounded-md border border-worship-item-border/70 bg-worship-item-bg px-2 py-0.5 text-sm font-medium shadow-[inset_0_1px_0_0_var(--worship-highlight-inset)]"
                        >
                          {row.person}
                        </span>
                      ))}
                    </div>
                    <span className="hidden text-xs tabular-nums text-muted-foreground sm:inline">
                      {group.rows.length}명
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="border-t border-border px-4 py-3">
              <h3 className="text-xs font-semibold text-muted-foreground">미배정 파트</h3>
              {unassigned.length > 0 ? (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {unassigned.map((part) => (
                    <li
                      key={part}
                      className="rounded-md border border-dashed border-border bg-muted/30 px-2.5 py-1 text-xs font-medium text-muted-foreground"
                    >
                      {part}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">기대 파트가 모두 배정되었습니다.</p>
              )}
            </div>
          </section>
        </section>
      </WorshipPage>

      <footer
        className={cn(
          'sticky bottom-0 z-20 border-t border-border',
          'bg-worship-panel/95 backdrop-blur-sm',
          'px-4 py-3 shadow-worship-item lg:px-8',
        )}
      >
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3">
          <BackToOrg to={`${base}/lineups`} label="편성 목록" />
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to={base}>팀 개요</Link>
            </Button>
            <Button
              type="button"
              variant="cta"
              size="md"
              onClick={() =>
                toast.message(
                  kind === 'praise'
                    ? '편성 저장은 P7에서 연결합니다.'
                    : '성부 편성 저장은 P7에서 연결합니다.',
                )
              }
            >
              저장
            </Button>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-worship-item-border bg-worship-item-bg px-4 py-3 shadow-worship-item">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold tracking-tight tabular-nums">{value}</p>
    </div>
  );
}

function InfoCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-worship-item-border bg-worship-item-bg px-4 py-4 shadow-worship-item">
      <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {title}
      </h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}
