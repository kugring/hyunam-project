import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  findLineup,
  findPraise,
  formatServiceDate,
  lineupsFor,
  PRAISE_ASSIGNMENTS,
  PRAISE_MEMBERS,
  setlistsFor,
} from '@/features/worship/worship-fixtures';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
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
  WorshipList,
  WorshipListLink,
  WorshipPage,
} from '@/pages/worship/worship-layout';
import { createPraiseSetlist } from '@/lib/api/resources/praise-setlists';
import { PraiseSetlistWorkspacePage } from '@/pages/worship/setlist-workspace-page';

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
      {rows.length === 0 ? (
        <EmptyState
          title="콘티가 없습니다"
          description="새 콘티를 만들어 예배 순서를 잡으세요."
          action={
            <Button asChild size="md">
              <Link to={`${base}/setlists/new`}>콘티 생성</Link>
            </Button>
          }
        />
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

export function PraiseSetlistDetailPage() {
  return <PraiseSetlistWorkspacePage />;
}

export function PraiseSetlistEditPage() {
  const { id, setlistId } = useParams();
  if (!id || !setlistId) return <MissingOrg />;
  return <Navigate to={`/worship/praises/${id}/setlists/${setlistId}`} replace />;
}

const setlistFormSchema = z.object({
  title: z.string().trim().min(1, '제목을 입력해 주세요.'),
  service_date: z.string().min(1, '예배일을 입력해 주세요.'),
});

type SetlistFormValues = z.infer<typeof setlistFormSchema>;

function SetlistFormPage() {
  const { id } = useParams();
  const org = findPraise(id);
  const navigate = useNavigate();
  const form = useForm<SetlistFormValues>({
    resolver: zodResolver(setlistFormSchema),
    defaultValues: {
      title: '',
      service_date: '',
    },
  });

  if (!org) {
    return <MissingOrg />;
  }
  const base = `/worship/praises/${org.id}`;

  return (
    <WorshipPage title="콘티 생성" description={org.name}>
      <OrgSubNav base={base} kind="praise" />
      <Form {...form}>
        <form
          className="flex max-w-lg flex-col gap-4"
          onSubmit={form.handleSubmit(async (values) => {
            try {
              const created = await createPraiseSetlist(org.id, {
                title: values.title,
                service_date: values.service_date,
              });
              toast.success('콘티를 만들었습니다.');
              navigate(`${base}/setlists/${created.data.id}`);
            } catch (err) {
              toast.error(err instanceof Error ? err.message : '콘티를 만들지 못했습니다.');
            }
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
  return <SetlistFormPage />;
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
      {rows.length === 0 ? (
        <EmptyState title="편성이 없습니다" description="예배 담당 편성을 추가하면 여기에 표시됩니다." />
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
      <ul className="divide-y divide-border border-y border-border">
        {PRAISE_ASSIGNMENTS.map((a) => (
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
      <ul className="divide-y divide-border border-y border-border">
        {PRAISE_MEMBERS.map((m) => (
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
