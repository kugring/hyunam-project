import { Link, Navigate, useParams } from 'react-router-dom';
import {
  assignmentsForLineup,
  CHOIR_MEMBERS,
  earliestSetlistDate,
  EXPECTED_CHOIR_PARTS,
  findChoir,
  findLineup,
  formatServiceDate,
  lineupAssignmentCount,
  lineupsFor,
  lineupLabel,
  setlistListMeta,
  setlistsFor,
  unassignedParts,
} from '@/features/worship/worship-fixtures';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { EntityMark } from '@/components/worship/entity-mark';
import { LineupDetailView } from '@/components/worship/lineup-detail-view';
import {
  OrgSubNav,
  StatusBadge,
  WorshipList,
  WorshipListLink,
  WorshipPage,
} from '@/pages/worship/worship-layout';
import { ChoirSetlistWorkspacePage } from '@/pages/worship/setlist-workspace-page';

function MissingOrg() {
  return (
    <WorshipPage title="성가대를 찾을 수 없습니다">
      <PageStatus
        status="empty"
        emptyTitle="없는 Choir입니다"
        emptyAction={
          <Button asChild>
            <Link to="/worship">Worship 홈</Link>
          </Button>
        }
      />
    </WorshipPage>
  );
}

export function ChoirDetailPage() {
  const { id } = useParams();
  const org = findChoir(id);
  if (!org) return <MissingOrg />;
  const base = `/worship/choirs/${org.id}`;
  const nextDate = earliestSetlistDate(org.id);

  return (
    <WorshipPage
      title={org.name}
      description={org.description}
      eyebrow="성가대"
      actions={
        <Button asChild variant="worship" className="shadow-raised">
          <Link to={`${base}/setlists`}>콘티 열기</Link>
        </Button>
      }
    >
      <OrgSubNav base={base} kind="choir" />
      <dl className="grid max-w-xl gap-0 overflow-hidden rounded-2xl bg-surface-raised text-sm shadow-raised ring-1 ring-border/70">
        <div className="flex justify-between gap-4 border-b border-border/80 px-4 py-3">
          <dt className="text-muted-foreground">구성원</dt>
          <dd className="font-medium tabular-nums">{CHOIR_MEMBERS.length}명</dd>
        </div>
        <div className="flex justify-between gap-4 px-4 py-3">
          <dt className="text-muted-foreground">다음 콘티</dt>
          <dd className="font-medium tabular-nums">
            {nextDate ? formatServiceDate(nextDate) : '없음'}
          </dd>
        </div>
      </dl>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <Link to={`${base}/lineups`}>편성</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to={`${base}/practice/pr2`}>연습방</Link>
        </Button>
      </div>
    </WorshipPage>
  );
}

export function ChoirSetlistsPage() {
  const { id } = useParams();
  const org = findChoir(id);
  if (!org) return <MissingOrg />;
  const base = `/worship/choirs/${org.id}`;
  const rows = setlistsFor(org.id);

  return (
    <WorshipPage title={`${org.name} · 콘티`}>
      <OrgSubNav base={base} kind="choir" />
      {rows.length === 0 ? (
        <EmptyState title="콘티가 없습니다" description="콘티를 만들면 예배 순서를 여기서 관리합니다." />
      ) : (
        <WorshipList>
          {rows.map((item) => (
            <li key={item.id}>
              <WorshipListLink
                to={`${base}/setlists/${item.id}`}
                leading={<EntityMark label={item.title} className="size-9 rounded-lg text-xs" />}
                title={item.title}
                meta={setlistListMeta(item)}
              />
            </li>
          ))}
        </WorshipList>
      )}
    </WorshipPage>
  );
}

export function ChoirSetlistDetailPage() {
  return <ChoirSetlistWorkspacePage />;
}

export function ChoirSetlistEditPage() {
  const { id, setlistId } = useParams();
  if (!id || !setlistId) return <MissingOrg />;
  return <Navigate to={`/worship/choirs/${id}/setlists/${setlistId}`} replace />;
}

export function ChoirLineupsPage() {
  const { id } = useParams();
  const org = findChoir(id);
  if (!org) return <MissingOrg />;
  const base = `/worship/choirs/${org.id}`;
  const rows = lineupsFor(org.id);

  return (
    <WorshipPage
      title={`${org.name} · 편성`}
      description="예배일별 성부·지휘·반주 편성입니다. 상태와 배정은 편성(Lineup)에만 있습니다."
    >
      <OrgSubNav base={base} kind="choir" />
      {rows.length === 0 ? (
        <EmptyState
          title="편성이 없습니다"
          description="성가대 편성을 추가하면 여기에 상태와 배정이 표시됩니다."
        />
      ) : (
        <WorshipList>
          {rows.map((item) => {
            const count = lineupAssignmentCount(item.id);
            const missing = unassignedParts(
              assignmentsForLineup(item.id),
              EXPECTED_CHOIR_PARTS,
            );
            return (
              <li key={item.id}>
                <WorshipListLink
                  to={`${base}/lineups/${item.id}`}
                  leading={
                    <EntityMark label={item.service_date} className="size-9 rounded-lg text-xs" />
                  }
                  title={
                    <span className="inline-flex flex-wrap items-center gap-2">
                      {lineupLabel(item.service_date)}
                      <StatusBadge status={item.status} />
                    </span>
                  }
                  meta={
                    <span className="flex flex-col items-start gap-0.5 sm:items-end">
                      <span>
                        배정 {count}명
                        {missing.length > 0 ? ` · 미배정 ${missing.length}` : ''}
                      </span>
                    </span>
                  }
                />
              </li>
            );
          })}
        </WorshipList>
      )}
    </WorshipPage>
  );
}

export function ChoirLineupDetailPage() {
  const { id, lineupId } = useParams();
  const org = findChoir(id);
  const lineup = findLineup(lineupId);
  if (!org || !lineup || lineup.org_id !== org.id) return <MissingOrg />;
  const base = `/worship/choirs/${org.id}`;

  return (
    <WorshipPage
      title={lineupLabel(lineup.service_date)}
      description={org.name}
      actions={<StatusBadge status={lineup.status} />}
      fillHeight
    >
      <LineupDetailView
        org={org}
        lineup={lineup}
        base={base}
        kind="choir"
        expectedParts={EXPECTED_CHOIR_PARTS}
        setlistPath={(setlistId) => `${base}/setlists/${setlistId}`}
      />
    </WorshipPage>
  );
}

export function ChoirMembersPage() {
  const { id } = useParams();
  const org = findChoir(id);
  if (!org) return <MissingOrg />;
  const base = `/worship/choirs/${org.id}`;

  return (
    <WorshipPage title={`${org.name} · 구성원`}>
      <OrgSubNav base={base} kind="choir" />
      <ul className="divide-y divide-border border-y border-border">
        {CHOIR_MEMBERS.map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-4 py-3 text-sm">
            <p className="font-medium">{m.name}</p>
            <p className="text-muted-foreground">
              {m.role}
              {m.is_leader ? ' · 리더' : ''}
            </p>
          </li>
        ))}
      </ul>
    </WorshipPage>
  );
}
