import { Link } from 'react-router-dom';
import {
  CHOIRS,
  formatServiceDate,
  PRAISES,
  SETLISTS,
} from '@/features/worship/worship-fixtures';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { WorshipList, WorshipListLink, WorshipPage } from '@/pages/worship/worship-layout';
import { cn } from '@/lib/utils';

function setlistHref(orgId: string, setlistId: string) {
  return orgId.startsWith('c')
    ? `/worship/choirs/${orgId}/setlists/${setlistId}`
    : `/worship/praises/${orgId}/setlists/${setlistId}`;
}

function orgName(orgId: string) {
  return (
    PRAISES.find((p) => p.id === orgId)?.name ??
    CHOIRS.find((c) => c.id === orgId)?.name ??
    '팀'
  );
}

/**
 * Worship 홈.
 * OpenAPI에 있는 필드만 쓴다.
 * Praise/Choir: name·description · 목록 길이는 현재 응답 items.length
 * Setlist: title·service_date·theme·scripture_reference·leader_note
 * (member_count·item_count·next_service·콘티 status는 표시하지 않음)
 */
export function WorshipHomePage() {
  const upcoming = SETLISTS.slice()
    .sort((a, b) => a.service_date.localeCompare(b.service_date))
    .slice(0, 4);
  const highlight = upcoming[0];
  const rest = upcoming.slice(1);
  const orgs = [...PRAISES, ...CHOIRS];

  return (
    <WorshipPage
      title="홈"
      description="예배 콘티·팀·곡 라이브러리를 한곳에서 엽니다."
      actions={
        <Button size="md" variant="cta" asChild>
          <Link to="/worship/songs">곡 라이브러리</Link>
        </Button>
      }
    >
      <section
        className="grid gap-3 sm:grid-cols-2"
        aria-label="팀 요약"
      >
        <TeamSummaryCard
          label="찬양팀"
          count={PRAISES.length}
          names={PRAISES.map((p) => p.name)}
          descriptions={PRAISES.map((p) => p.description).filter(Boolean)}
          to="/worship/manage/praises"
        />
        <TeamSummaryCard
          label="성가대"
          count={CHOIRS.length}
          names={CHOIRS.map((c) => c.name)}
          descriptions={CHOIRS.map((c) => c.description).filter(Boolean)}
          to="/worship/manage/choirs"
        />
      </section>

      {highlight ? (
        <section className="relative overflow-hidden rounded-2xl border border-worship-item-border bg-worship-panel shadow-worship-item">
          <div
            aria-hidden
            className="pointer-events-none absolute -left-10 top-0 size-48 rounded-full bg-worship-wash-strong blur-2xl"
          />
          <div className="relative flex flex-col gap-4 border-l-4 border-area-worship bg-worship-hero px-5 py-5 lg:flex-row lg:items-end lg:justify-between lg:px-6 lg:py-6">
            <div className="min-w-0">
              <p className="text-sm font-medium text-area-worship-text">다음 콘티</p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight lg:text-2xl">
                {highlight.title}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                {orgName(highlight.org_id)} · {formatServiceDate(highlight.service_date)}
              </p>
              {highlight.theme ? (
                <p className="mt-2 text-sm font-medium text-foreground">주제 · {highlight.theme}</p>
              ) : null}
              {highlight.scripture_reference ? (
                <p className="mt-1 text-sm text-muted-foreground">
                  본문 · {highlight.scripture_reference}
                </p>
              ) : null}
              {highlight.leader_note ? (
                <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                  {highlight.leader_note}
                </p>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">
                  곡 수·총 시간은 콘티를 열면 항목 소요시간으로 확인합니다.
                </p>
              )}
            </div>
            <Button size="md" variant="cta" asChild className="shrink-0">
              <Link to={setlistHref(highlight.org_id, highlight.id)}>콘티 열기</Link>
            </Button>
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

      <section className="flex flex-col gap-2">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-sm font-semibold tracking-wide text-foreground">팀</h2>
          <Link
            to="/worship/songs"
            className="text-sm font-medium text-area-worship-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            곡 찾기
          </Link>
        </div>
        {orgs.length === 0 ? (
          <EmptyState
            title="등록된 팀이 없습니다"
            description="관리 메뉴에서 찬양팀·성가대를 추가하면 사이드바와 이 목록에 나타납니다."
          />
        ) : (
          <WorshipList>
            {orgs.map((org) => {
              const to =
                org.kind === 'CHOIR' ? `/worship/choirs/${org.id}` : `/worship/praises/${org.id}`;
              return (
                <li key={org.id}>
                  <WorshipListLink
                    to={to}
                    title={
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="truncate">{org.name}</span>
                        <span className="text-xs font-medium text-area-worship-text">
                          {org.kind === 'CHOIR' ? '성가대' : '찬양팀'}
                        </span>
                        {org.description ? (
                          <span className="line-clamp-2 text-sm font-normal text-muted-foreground">
                            {org.description}
                          </span>
                        ) : null}
                      </span>
                    }
                    trailing={<span className="font-medium text-area-worship-text">열기</span>}
                  />
                </li>
              );
            })}
          </WorshipList>
        )}
      </section>

      {rest.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold tracking-wide text-foreground">이어지는 콘티</h2>
          <WorshipList>
            {rest.map((item) => (
              <li key={item.id}>
                <WorshipListLink
                  to={setlistHref(item.org_id, item.id)}
                  title={item.title}
                  meta={
                    <span className="flex flex-col gap-0.5 text-left sm:max-w-md">
                      <span className="tabular-nums">
                        {orgName(item.org_id)} · {formatServiceDate(item.service_date)}
                      </span>
                      {item.theme ? (
                        <span className="line-clamp-1 text-muted-foreground">주제 · {item.theme}</span>
                      ) : null}
                    </span>
                  }
                  trailing={<span className="font-medium text-area-worship-text">열기</span>}
                />
              </li>
            ))}
          </WorshipList>
        </section>
      ) : null}
    </WorshipPage>
  );
}

function TeamSummaryCard({
  label,
  count,
  names,
  descriptions,
  to,
}: {
  label: string;
  count: number;
  names: string[];
  descriptions: string[];
  to: string;
}) {
  const leadName = names[0] ?? '없음';
  const leadDesc = descriptions[0];

  return (
    <Link
      to={to}
      className={cn(
        'flex flex-col gap-3 rounded-2xl border border-worship-item-border bg-worship-hero px-4 py-4',
        'shadow-worship-item transition-[transform,box-shadow,border-color] duration-[var(--duration-fast)] ease-[var(--ease-out)]',
        'hover:-translate-y-0.5 hover:border-area-worship/55 hover:shadow-worship-item-hover',
        'active:translate-y-0 active:scale-[0.99]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        <span className="rounded-md bg-secondary px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-secondary-foreground">
          {count}팀
        </span>
      </div>
      <div className="min-w-0">
        <p className="truncate text-lg font-semibold tracking-tight text-foreground">{leadName}</p>
        {leadDesc ? (
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{leadDesc}</p>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">설명이 없습니다.</p>
        )}
        {names.length > 1 ? (
          <p className="mt-2 text-xs text-muted-foreground">
            외 {names.length - 1}팀 · {names.slice(1).join(', ')}
          </p>
        ) : null}
      </div>
      <span className="text-sm font-medium text-area-worship-text">관리 열기</span>
    </Link>
  );
}
