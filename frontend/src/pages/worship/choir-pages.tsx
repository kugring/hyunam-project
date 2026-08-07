import { Link, Navigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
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
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import {
  BackToOrg,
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
    <WorshipPage title={org.name} description={org.description}>
      <OrgSubNav base={base} kind="choir" />
      <dl className="grid max-w-xl gap-2 text-sm">
        <div className="flex justify-between gap-4 border-b border-border py-2">
          <dt className="text-muted-foreground">구성원</dt>
          <dd className="tabular-nums">{org.member_count}명</dd>
        </div>
        <div className="flex justify-between gap-4 border-b border-border py-2">
          <dt className="text-muted-foreground">다음 예배</dt>
          <dd className="tabular-nums">{formatServiceDate(org.next_service)}</dd>
        </div>
      </dl>
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link to={`${base}/setlists`}>콘티</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to={`${base}/lineups`}>편성</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to={`${base}/practice/pr2`}>연습방(P6-09)</Link>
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
                meta={`${formatServiceDate(item.service_date)} · ${item.item_count}곡`}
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
    <WorshipPage title={`${org.name} · 편성`}>
      <OrgSubNav base={base} kind="choir" />
      {rows.length === 0 ? (
        <EmptyState title="편성이 없습니다" description="성가대 편성을 추가하면 여기에 표시됩니다." />
      ) : (
        <WorshipList>
          {rows.map((item) => (
            <li key={item.id}>
              <WorshipListLink
                to={`${base}/lineups/${item.id}`}
                title={
                  <>
                    {item.title}
                    <StatusBadge status={item.status} />
                  </>
                }
                meta={formatServiceDate(item.service_date)}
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
  const base = `/worship/choirs/${org.id}`;

  return (
    <WorshipPage title={lineup.title} description="SATB·지휘·반주 배정">
      <OrgSubNav base={base} kind="choir" />
      <StatusBadge status={lineup.status} />
      <ul className="divide-y divide-border border-y border-border">
        {CHOIR_ASSIGNMENTS.map((a) => (
          <li key={a.id} className="flex items-center justify-between gap-4 py-3 text-sm">
            <p className="font-medium">{a.person}</p>
            <p className="text-muted-foreground">{a.part}</p>
          </li>
        ))}
      </ul>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => toast.message('성부 편성 저장은 P7에서 연결합니다.')}
      >
        저장
      </Button>
      <BackToOrg to={`${base}/lineups`} label="편성 목록" />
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
