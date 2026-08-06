import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  findLineup,
  findPraise,
  findSetlist,
  formatServiceDate,
  lineupsFor,
  PRAISE_ASSIGNMENTS,
  PRAISE_MEMBERS,
  SETLIST_ITEMS,
  setlistsFor,
  SONGS,
} from '@/worship/worship-fixtures';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  BackToOrg,
  OrgSubNav,
  StatusBadge,
  WorshipPage,
} from '@/pages/worship/worship-layout';

function MissingOrg() {
  return (
    <WorshipPage title="찬양팀을 찾을 수 없습니다">
      <PageStatus
        status="empty"
        emptyTitle="없는 Praise입니다"
        emptyAction={
          <Button asChild>
            <Link to="/worship">Worship 홈</Link>
          </Button>
        }
      />
    </WorshipPage>
  );
}

export function PraiseDetailPage() {
  const { id } = useParams();
  const org = findPraise(id);
  if (!org) return <MissingOrg />;
  const base = `/worship/praises/${org.id}`;

  return (
    <WorshipPage title={org.name} description={org.description}>
      <OrgSubNav base={base} kind="praise" />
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
          <Link to={`${base}/practice/pr1`}>연습방(P6-09)</Link>
        </Button>
      </div>
    </WorshipPage>
  );
}

export function PraiseSetlistsPage() {
  const { id } = useParams();
  const org = findPraise(id);
  if (!org) return <MissingOrg />;
  const base = `/worship/praises/${org.id}`;
  const rows = setlistsFor(org.id);

  return (
    <WorshipPage
      title={`${org.name} · 콘티`}
      actions={
        <Button asChild>
          <Link to={`${base}/setlists/new`}>콘티 생성</Link>
        </Button>
      }
    >
      <OrgSubNav base={base} kind="praise" />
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

export function PraiseSetlistDetailPage() {
  const { id, setlistId } = useParams();
  const org = findPraise(id);
  const setlist = findSetlist(setlistId);
  if (!org || !setlist || setlist.org_id !== org.id) return <MissingOrg />;
  const base = `/worship/praises/${org.id}`;

  return (
    <WorshipPage title={setlist.title} description={formatServiceDate(setlist.service_date)}>
      <OrgSubNav base={base} kind="praise" />
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={setlist.status} />
        <Button asChild size="sm" variant="outline">
          <Link to={`${base}/setlists/${setlist.id}/edit`}>편집</Link>
        </Button>
      </div>
      <ol className="flex flex-col gap-2">
        {SETLIST_ITEMS.map((item) => (
          <li
            key={item.id}
            className="flex items-center justify-between rounded-lg border border-border px-4 py-3 text-sm"
          >
            <span>
              {item.sort_order}. {item.title}
            </span>
            <span className="text-muted-foreground">Key {item.key_label}</span>
          </li>
        ))}
      </ol>
      <BackToOrg to={`${base}/setlists`} label="콘티 목록" />
    </WorshipPage>
  );
}

const setlistFormSchema = z.object({
  title: z.string().trim().min(1, '제목을 입력해 주세요.'),
  service_date: z.string().min(1, '예배일을 입력해 주세요.'),
});

type SetlistFormValues = z.infer<typeof setlistFormSchema>;

function SetlistFormPage({ mode }: { mode: 'new' | 'edit' }) {
  const { id, setlistId } = useParams();
  const org = findPraise(id);
  const existing = mode === 'edit' ? findSetlist(setlistId) : undefined;
  const navigate = useNavigate();
  const form = useForm<SetlistFormValues>({
    resolver: zodResolver(setlistFormSchema),
    defaultValues: {
      title: existing?.title ?? '',
      service_date: existing?.service_date ?? '',
    },
  });

  if (!org || (mode === 'edit' && (!existing || existing.org_id !== org.id))) {
    return <MissingOrg />;
  }
  const base = `/worship/praises/${org.id}`;

  return (
    <WorshipPage title={mode === 'new' ? '콘티 생성' : '콘티 편집'} description={org.name}>
      <OrgSubNav base={base} kind="praise" />
      <Form {...form}>
        <form
          className="flex max-w-lg flex-col gap-4"
          onSubmit={form.handleSubmit((values) => {
            toast.success(mode === 'new' ? '콘티를 만들었습니다(미리보기).' : '콘티를 저장했습니다(미리보기).');
            navigate(`${base}/setlists`);
            void values;
          })}
        >
          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>제목</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="service_date"
            render={({ field }) => (
              <FormItem>
                <FormLabel>예배일</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="flex gap-2">
            <Button type="submit">저장</Button>
            <Button type="button" variant="outline" onClick={() => navigate(-1)}>
              취소
            </Button>
          </div>
        </form>
      </Form>
    </WorshipPage>
  );
}

export function PraiseSetlistNewPage() {
  return <SetlistFormPage mode="new" />;
}

export function PraiseSetlistEditPage() {
  return <SetlistFormPage mode="edit" />;
}

export function PraiseLineupsPage() {
  const { id } = useParams();
  const org = findPraise(id);
  if (!org) return <MissingOrg />;
  const base = `/worship/praises/${org.id}`;
  const rows = lineupsFor(org.id);

  return (
    <WorshipPage title={`${org.name} · 편성`}>
      <OrgSubNav base={base} kind="praise" />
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

export function PraiseLineupDetailPage() {
  const { id, lineupId } = useParams();
  const org = findPraise(id);
  const lineup = findLineup(lineupId);
  if (!org || !lineup || lineup.org_id !== org.id) return <MissingOrg />;
  const base = `/worship/praises/${org.id}`;

  return (
    <WorshipPage title={lineup.title} description={formatServiceDate(lineup.service_date)}>
      <OrgSubNav base={base} kind="praise" />
      <StatusBadge status={lineup.status} />
      <ul className="grid gap-2 sm:grid-cols-2">
        {PRAISE_ASSIGNMENTS.map((a) => (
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
        onClick={() => toast.message('편성 저장은 P7에서 연결합니다.')}
      >
        저장
      </Button>
      <BackToOrg to={`${base}/lineups`} label="편성 목록" />
    </WorshipPage>
  );
}

export function PraiseMembersPage() {
  const { id } = useParams();
  const org = findPraise(id);
  if (!org) return <MissingOrg />;
  const base = `/worship/praises/${org.id}`;

  return (
    <WorshipPage title={`${org.name} · 구성원`}>
      <OrgSubNav base={base} kind="praise" />
      <ul className="grid gap-2 sm:grid-cols-2">
        {PRAISE_MEMBERS.map((m) => (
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

export function PraiseSongsPage() {
  const { id } = useParams();
  const org = findPraise(id);
  if (!org) return <MissingOrg />;
  const base = `/worship/praises/${org.id}`;

  return (
    <WorshipPage title={`${org.name} · 곡 라이브러리`}>
      <OrgSubNav base={base} kind="praise" />
      <ul className="flex flex-col gap-2">
        {SONGS.map((song) => (
          <li
            key={song.id}
            className="flex items-center justify-between rounded-lg border border-border px-4 py-3 text-sm"
          >
            <div>
              <p className="font-medium">{song.title}</p>
              <p className="text-muted-foreground">{song.artist}</p>
            </div>
            <span className="text-muted-foreground">Key {song.default_key}</span>
          </li>
        ))}
      </ul>
    </WorshipPage>
  );
}
