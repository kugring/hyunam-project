import { Link, Navigate, useParams } from 'react-router-dom';
import {
  CHOIR_ASSIGNMENTS,
  CHOIR_MEMBERS,
  findChoir,
  findLineup,
  formatServiceDate,
  lineupsFor,
  setlistsFor,
} from '@/features/worship/worship-fixtures';
import { PageStatus } from '@/components/feedback/page-status';
import { LineupDetailView } from '@/components/worship/lineups/lineup-detail-view';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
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

  return (
    <WorshipPage
      title={org.name}
      description={org.description || '성가대 개요. 콘티·편성·구성원은 아래 또는 왼쪽 메뉴에서 엽니다.'}
    >
      <OrgSubNav base={base} kind="choir" />
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link to={`${base}/setlists`}>콘티</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to={`${base}/lineups`}>편성</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to={`${base}/members`}>구성원</Link>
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
                title={item.title}
                meta={
                  <span className="flex flex-col gap-0.5">
                    <span className="tabular-nums">{formatServiceDate(item.service_date)}</span>
                    {item.leader_note ? (
                      <span className="line-clamp-1">{item.leader_note}</span>
                    ) : null}
                  </span>
                }
                trailing={<span className="font-medium text-area-worship-text">열기</span>}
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
  const assignmentCount = CHOIR_ASSIGNMENTS.length;

  return (
    <WorshipPage
      title="편성"
      description={`${org.name} · Lineup status와 성부 배정(assignments)을 관리합니다.`}
    >
      <OrgSubNav base={base} kind="choir" />
      {rows.length === 0 ? (
        <EmptyState title="편성이 없습니다" description="성가대 편성을 추가하면 상태·배정이 여기에 표시됩니다." />
      ) : (
        <WorshipList>
          {rows.map((item) => (
            <li key={item.id}>
              <WorshipListLink
                to={`${base}/lineups/${item.id}`}
                title={
                  <span className="inline-flex flex-wrap items-center gap-2">
                    {item.title}
                    <StatusBadge status={item.status} />
                  </span>
                }
                meta={
                  <span className="flex flex-col gap-0.5">
                    <span className="tabular-nums">{formatServiceDate(item.service_date)}</span>
                    <span>
                      {item.status === 'CONFIRMED' ? '확정' : '초안'} · 배정 {assignmentCount}명
                    </span>
                  </span>
                }
                trailing={<span className="font-medium text-area-worship-text">열기</span>}
              />
            </li>
          ))}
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

  return (
    <LineupDetailView
      kind="choir"
      org={org}
      lineup={lineup}
      assignments={CHOIR_ASSIGNMENTS}
    />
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
