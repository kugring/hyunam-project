import { Link } from 'react-router-dom';
import { Music2 } from 'lucide-react';
import {
  CHOIRS,
  earliestSetlistDate,
  formatServiceDate,
  LINEUPS,
  PRAISES,
  SETLISTS,
  type WorshipSetlist,
} from '@/features/worship/worship-fixtures';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { EntityMark } from '@/components/worship/entity-mark';
import { SectionHeader } from '@/components/worship/section-header';
import { StatusBadge, WORSHIP_CONTENT_SHELL } from '@/pages/worship/worship-layout';
import { cn } from '@/lib/utils';

function setlistHref(orgId: string, setlistId: string) {
  return orgId.startsWith('c')
    ? `/worship/choirs/${orgId}/setlists/${setlistId}`
    : `/worship/praises/${orgId}/setlists/${setlistId}`;
}

function lineupHref(orgId: string, lineupId: string) {
  return orgId.startsWith('c')
    ? `/worship/choirs/${orgId}/lineups/${lineupId}`
    : `/worship/praises/${orgId}/lineups/${lineupId}`;
}

function orgName(orgId: string) {
  return (
    PRAISES.find((p) => p.id === orgId)?.name ??
    CHOIRS.find((c) => c.id === orgId)?.name ??
    '팀'
  );
}

function matchingLineup(orgId: string, serviceDate: string) {
  return LINEUPS.find((row) => row.org_id === orgId && row.service_date === serviceDate);
}

function SetlistFieldChips({ item }: { item: WorshipSetlist }) {
  const chips: string[] = [];
  if (item.theme?.trim()) chips.push(item.theme.trim());
  if (item.scripture_reference?.trim()) chips.push(item.scripture_reference.trim());
  if (chips.length === 0) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {chips.map((chip) => (
        <Badge key={chip} variant="worship">
          {chip}
        </Badge>
      ))}
    </div>
  );
}

export function WorshipHomePage() {
  const upcoming = SETLISTS.slice()
    .sort((a, b) => a.service_date.localeCompare(b.service_date))
    .slice(0, 3);
  const highlight = upcoming[0];
  const rest = upcoming.slice(1);
  const orgs = [...PRAISES, ...CHOIRS];
  const highlightLineup = highlight
    ? matchingLineup(highlight.org_id, highlight.service_date)
    : undefined;

  return (
    <div className={cn(WORSHIP_CONTENT_SHELL, 'gap-7 lg:gap-8')}>
      <header className="max-w-2xl animate-reveal-up">
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-area-worship-text">
          Worship
        </p>
        <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">
          이번 주 예배를 준비하세요
        </h1>
        <p className="mt-2 text-muted-foreground">
          다가오는 콘티와 같은 날 편성부터 확인하세요.
        </p>
      </header>

      {highlight ? (
        <section
          className="relative overflow-hidden rounded-2xl bg-worship-hero px-5 py-6 shadow-panel ring-1 ring-area-worship/30 lg:px-7 lg:py-8"
          aria-label="다음 할 일"
        >
          <span
            aria-hidden
            className="pointer-events-none absolute -right-8 -top-10 size-40 rounded-full bg-area-worship/20 blur-2xl"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute -bottom-12 left-1/3 size-48 rounded-full bg-info-solid/15 blur-3xl"
          />
          <span aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-area-worship" />
          <div className="relative flex flex-wrap items-center gap-2 pl-1">
            <p className="text-sm font-semibold text-area-worship-text">다음 할 일</p>
            <Badge variant="neutral" className="tabular-nums">
              {formatServiceDate(highlight.service_date)}
            </Badge>
            {highlightLineup ? (
              <StatusBadge status={highlightLineup.status} />
            ) : (
              <Badge variant="warning">편성 없음</Badge>
            )}
          </div>

          <div className="relative mt-3 flex flex-col gap-5 pl-1 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <h2 className="text-2xl font-semibold tracking-tight lg:text-3xl">
                {highlight.title}
              </h2>
              <p className="mt-1.5 text-sm text-muted-foreground">{orgName(highlight.org_id)}</p>
              <SetlistFieldChips item={highlight} />
              {highlight.leader_note?.trim() ? (
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-foreground/90">
                  <span className="font-medium text-area-worship-text">리더 메모 · </span>
                  {highlight.leader_note.trim()}
                </p>
              ) : null}
              <p className="mt-3 text-xs text-muted-foreground">
                {highlightLineup
                  ? highlightLineup.status === 'CONFIRMED'
                    ? '같은 예배일 편성이 확정되어 있습니다. 콘티를 열어 곡 순서를 확인하세요.'
                    : '같은 예배일 편성이 초안입니다. 콘티와 함께 담당을 마무리하세요.'
                  : '같은 예배일 편성이 아직 없습니다. 콘티를 연 뒤 편성 화면에서 담당을 잡으세요.'}
              </p>
            </div>
            <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:flex-col">
              <Button size="md" variant="worship" asChild className="shadow-panel">
                <Link to={setlistHref(highlight.org_id, highlight.id)}>콘티 열기</Link>
              </Button>
              {highlightLineup ? (
                <Button size="md" variant="outline" asChild>
                  <Link to={lineupHref(highlight.org_id, highlightLineup.id)}>편성 보기</Link>
                </Button>
              ) : (
                <Button size="md" variant="outline" asChild>
                  <Link
                    to={
                      highlight.org_id.startsWith('c')
                        ? `/worship/choirs/${highlight.org_id}/lineups`
                        : `/worship/praises/${highlight.org_id}/lineups`
                    }
                  >
                    편성으로
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </section>
      ) : (
        <EmptyState
          title="다가오는 콘티가 없습니다"
          description="팀에서 콘티를 만들면 여기에 다음 할 일로 표시됩니다."
          action={
            <Button asChild size="md" variant="outline">
              <Link to="/worship/manage/praises">찬양팀 관리</Link>
            </Button>
          }
        />
      )}

      {rest.length > 0 ? (
        <section className="flex flex-col gap-3">
          <SectionHeader title="이어지는 콘티" />
          <ul className="flex flex-col gap-2.5">
            {rest.map((item, index) => {
              const lineup = matchingLineup(item.org_id, item.service_date);
              return (
                <li key={item.id}>
                  <Link
                    to={setlistHref(item.org_id, item.id)}
                    className="worship-item worship-item-interactive animate-stagger-in flex flex-col gap-1 rounded-xl px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                    style={{ animationDelay: `${index * 55}ms` }}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <EntityMark label={item.title} />
                      <span className="flex min-w-0 flex-col">
                        <span className="font-semibold tracking-tight">{item.title}</span>
                        <span className="text-sm text-muted-foreground tabular-nums">
                          {orgName(item.org_id)} · {formatServiceDate(item.service_date)}
                          {item.theme?.trim() ? ` · ${item.theme.trim()}` : ''}
                        </span>
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      {lineup ? <StatusBadge status={lineup.status} /> : null}
                      <Badge variant="worship">열기</Badge>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <SectionHeader
          title="팀"
          action={
            <Button asChild size="sm" variant="outline">
              <Link to="/worship/songs">
                <Music2 className="size-3.5" aria-hidden />
                곡 라이브러리
              </Link>
            </Button>
          }
        />
        {orgs.length === 0 ? (
          <EmptyState title="등록된 팀이 없습니다" description="관리 메뉴에서 팀을 추가하세요." />
        ) : (
          <ul className="flex flex-col gap-2.5">
            {orgs.map((org, index) => {
              const to =
                org.kind === 'CHOIR'
                  ? `/worship/choirs/${org.id}`
                  : `/worship/praises/${org.id}`;
              const nextDate = earliestSetlistDate(org.id);
              return (
                <li key={org.id}>
                  <Link
                    to={to}
                    className="worship-item worship-item-interactive animate-stagger-in flex flex-col gap-1 rounded-xl px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                    style={{ animationDelay: `${index * 55}ms` }}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <EntityMark label={org.name} />
                      <span className="flex min-w-0 flex-col">
                        <span className="font-semibold tracking-tight">{org.name}</span>
                        <span className="text-sm text-muted-foreground tabular-nums">
                          {org.kind === 'CHOIR' ? '성가대' : '찬양팀'}
                          {org.description.trim() ? ` · ${org.description.trim()}` : ''}
                          {nextDate ? ` · 다음 콘티 ${formatServiceDate(nextDate)}` : ''}
                        </span>
                      </span>
                    </span>
                    <Badge variant="worship">열기</Badge>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
