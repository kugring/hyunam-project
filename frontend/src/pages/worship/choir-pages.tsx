import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  CHOIR_ASSIGNMENTS,
  CHOIR_MEMBERS,
  findChoir,
  findLineup,
  findSetlist,
  formatServiceDate,
  lineupsFor,
  SETLIST_ITEMS,
  setlistsFor,
} from '@/worship/worship-fixtures';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import {
  BackToOrg,
  OrgSubNav,
  StatusBadge,
  WorshipPage,
} from '@/pages/worship/worship-layout';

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
          <dd>{org.member_count}명</dd>
        </div>
        <div className="flex justify-between gap-4 border-b border-border py-2">
          <dt className="text-muted-foreground">다음 예배</dt>
          <dd>{formatServiceDate(org.next_service)}</dd>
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
      <ul className="flex flex-col gap-2">
        {rows.map((item) => (
          <li key={item.id}>
            <Link
              to={`${base}/setlists/${item.id}`}
              className="flex flex-col gap-1 rounded-lg border border-border px-4 py-3 hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="flex items-center gap-2 font-medium">
                {item.title}
                <StatusBadge status={item.status} />
              </span>
              <span className="text-xs text-muted-foreground">
                {formatServiceDate(item.service_date)} · {item.item_count}곡
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </WorshipPage>
  );
}

export function ChoirSetlistDetailPage() {
  const { id, setlistId } = useParams();
  const org = findChoir(id);
  const setlist = findSetlist(setlistId);
  if (!org || !setlist || setlist.org_id !== org.id) return <MissingOrg />;
  const base = `/worship/choirs/${org.id}`;

  return (
    <WorshipPage title={setlist.title} description={formatServiceDate(setlist.service_date)}>
      <OrgSubNav base={base} kind="choir" />
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={setlist.status} />
        <Button asChild size="sm" variant="outline">
          <Link to={`${base}/setlists/${setlist.id}/edit`}>편집</Link>
        </Button>
      </div>
      <ol className="flex flex-col gap-2">
        {SETLIST_ITEMS.slice(0, 2).map((item) => (
          <li
            key={item.id}
            className="flex items-center justify-between rounded-lg border border-border px-4 py-3 text-sm"
          >
            <span>
              {item.sort_order}. {item.title}
            </span>
            <span className="text-muted-foreground">합창 악보</span>
          </li>
        ))}
      </ol>
      <BackToOrg to={`${base}/setlists`} label="콘티 목록" />
    </WorshipPage>
  );
}

export function ChoirSetlistEditPage() {
  const { id, setlistId } = useParams();
  const org = findChoir(id);
  const setlist = findSetlist(setlistId);
  if (!org || !setlist || setlist.org_id !== org.id) return <MissingOrg />;
  const base = `/worship/choirs/${org.id}`;

  return (
    <WorshipPage title="성가대 콘티 편집" description={setlist.title}>
      <OrgSubNav base={base} kind="choir" />
      <p className="text-sm text-muted-foreground">곡목 순서·제목 편집 골격입니다. 저장은 P7 연동.</p>
      <Button type="button" onClick={() => toast.success('콘티를 저장했습니다(미리보기).')}>
        저장
      </Button>
      <BackToOrg to={`${base}/setlists/${setlist.id}`} label="상세로" />
    </WorshipPage>
  );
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
      <ul className="flex flex-col gap-2">
        {rows.map((item) => (
          <li key={item.id}>
            <Link
              to={`${base}/lineups/${item.id}`}
              className="flex flex-col gap-1 rounded-lg border border-border px-4 py-3 hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="flex items-center gap-2 font-medium">
                {item.title}
                <StatusBadge status={item.status} />
              </span>
              <span className="text-xs text-muted-foreground">{formatServiceDate(item.service_date)}</span>
            </Link>
          </li>
        ))}
      </ul>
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
      <ul className="grid gap-2 sm:grid-cols-2">
        {CHOIR_ASSIGNMENTS.map((a) => (
          <li key={a.id} className="rounded-lg border border-border px-4 py-3 text-sm">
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
      <ul className="grid gap-2 sm:grid-cols-2">
        {CHOIR_MEMBERS.map((m) => (
          <li key={m.id} className="rounded-lg border border-border px-4 py-3 text-sm">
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
