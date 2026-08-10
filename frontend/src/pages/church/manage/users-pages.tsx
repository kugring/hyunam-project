import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useList } from '@/lib/api/use-list';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { ListFilterField, ListFilters } from '@/components/ui/list-filters';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatKstDateTime } from '@/lib/format';
import { ManagePageHeader } from '@/pages/church/manage/manage-page-header';
import {
  archiveUser,
  isLive,
  listUserMemberships,
  listUsers,
  restoreUser,
  type UserSummary,
} from '@/lib/api/resources/church-admin';

type Scope = 'ACTIVE' | 'DELETED' | 'ALL';

const columns: Column<UserSummary>[] = [
  {
    key: 'name',
    header: '이름',
    render: (r) => (
      <Link to={`/church/manage/users/${r.id}`} className="font-medium text-primary underline-offset-4 hover:underline">
        {r.name}
      </Link>
    ),
  },
  { key: 'position', header: '직책', render: (r) => r.position.name },
  { key: 'email', header: '이메일', render: (r) => r.email },
  {
    key: 'status',
    header: '상태',
    render: (r) => (r.deleted_at ? '보관' : '활성'),
  },
];

export function ManageUsersPage() {
  const [q, setQ] = useState('');
  const [scope, setScope] = useState<Scope>('ACTIVE');

  // 범위는 서버가 거른다 — 보관된 사용자를 못 받으면 '보관' 탭이 늘 비어 복원할
  // 대상을 고를 수 없다. 검색은 이미 받은 목록에서 한다.
  const { status, items, error } = useList((signal) => listUsers(scope, signal), [scope]);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (needle === '') return items;
    return items.filter((u) =>
      [u.name, u.email, u.nickname].some(
        (field) => field !== null && field.toLowerCase().includes(needle),
      ),
    );
  }, [q, items]);

  return (
    <div className="flex flex-col gap-4">
      <ManagePageHeader title="사용자" description="직책·연락처. 사용 여부는 deleted_at만." />
      <PageStatus
        status={status === 'ready' && rows.length === 0 ? 'empty' : status}
        errorDescription={error ?? undefined}
        emptyTitle={
          scope === 'DELETED' ? '보관된 사용자가 없습니다' : '조건에 맞는 사용자가 없습니다'
        }
        forbiddenDescription="사용자 관리는 직책 레벨 80 이상만 볼 수 있습니다."
      >
      <DataTable
        caption="사용자 목록"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        toolbar={
          <ListFilters>
            <ListFilterField label="검색">
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="이름·이메일"
                aria-label="사용자 검색"
              />
            </ListFilterField>
            <ListFilterField label="상태">
              <Select value={scope} onValueChange={(v) => setScope(v as Scope)}>
                <SelectTrigger aria-label="사용자 상태">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">활성</SelectItem>
                  <SelectItem value="DELETED">보관</SelectItem>
                  <SelectItem value="ALL">전체</SelectItem>
                </SelectContent>
              </Select>
            </ListFilterField>
          </ListFilters>
        }
      />
      </PageStatus>
    </div>
  );
}

export function ManageUserDetailPage() {
  const { id } = useParams();
  /*
   * 목록에서 찾는다. `GET /users/{id}`가 있지만 여기 필요한 건 그 한 명이고,
   * 보관된 사용자도 열려야 해서 ALL 범위로 받는다 — 복원 화면이 그 위에 선다.
   */
  const { status, items, error } = useList((signal) => listUsers('ALL', signal), []);
  const user = items.find((row) => row.id === id);
  const memberships = useList(
    (signal) => (id === undefined ? Promise.resolve([]) : listUserMemberships(id, signal)),
    [id],
  );
  // 조회는 fixture 그대로다. 보관·복원 결과만 로컬에 반영한다 —
  // 낙관적 갱신이 아니라 서버가 받아들인 **뒤에** 바꾼다 (P7-10b 교훈).
  const [deletedAt, setDeletedAt] = useState<string | null>(user?.deleted_at ?? null);
  const [confirmingArchive, setConfirmingArchive] = useState(false);

  if (status === 'loading' || status === 'error') {
    return (
      <div className="flex flex-col gap-4">
        <ManagePageHeader title="사용자" />
        <PageStatus status={status} errorDescription={error ?? undefined} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col gap-4">
        <ManagePageHeader title="사용자를 찾을 수 없습니다" />
        <PageStatus
          status="empty"
          emptyTitle="없는 사용자입니다"
          emptyAction={
            <Button asChild>
              <Link to="/church/manage/users">목록</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const archived = deletedAt !== null;

  return (
    <div className="flex flex-col gap-4">
      <ManagePageHeader
        title={user.name}
        description={`${archived ? '보관됨' : '활성'} · 보관·복원은 레벨 100 전용입니다.`}
        actions={
          <div className="flex gap-2">
            {archived ? (
              <Button
                type="button"
                onClick={async () => {
                  try {
                    await restoreUser(user.id);
                    // 복원 규칙: 개인 CafeAccount도 함께 복원된다 (아키텍처결정).
                    setDeletedAt(null);
                    toast.success(`'${user.name}'을(를) 복원했습니다.`);
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : '복원하지 못했습니다.');
                  }
                }}
              >
                복원
              </Button>
            ) : (
              <Button type="button" variant="outline" onClick={() => setConfirmingArchive(true)}>
                보관
              </Button>
            )}
          </div>
        }
      />

      <ConfirmDialog
        open={confirmingArchive}
        onOpenChange={setConfirmingArchive}
        title="사용자를 보관할까요?"
        target={user.name}
        description="개인 CafeAccount도 함께 보관됩니다. 보관·복원은 레벨 100 전용입니다."
        intent="destructive"
        softDelete
        confirmLabel="보관"
        onConfirm={async () => {
          try {
            await archiveUser(user.id);
            setDeletedAt(new Date().toISOString());
            toast.success(`'${user.name}'을(를) 보관했습니다.`);
          } catch (error) {
            toast.error(error instanceof Error ? error.message : '보관하지 못했습니다.');
          }
        }}
      />
      <dl className="grid max-w-xl gap-2 text-sm">
        <Row label="닉네임" value={user.nickname} />
        <Row label="이메일" value={user.email} />
        <Row label="전화" value={user.phone} />
        <Row
          label="직책"
          value={`${user.position.name} (레벨 ${user.position.authority_level})`}
        />
        <Row
          label="소속"
          value={
            memberships.items.length === 0
              ? '없음'
              : memberships.items
                  .map((m) => `${m.organization_name}${m.is_leader ? ' (리더)' : ''}`)
                  .join(', ')
          }
        />
        <Row label="deleted_at" value={deletedAt ? formatKstDateTime(deletedAt) : '—'} />
      </dl>
      <Button asChild variant="outline" size="sm">
        <Link to="/church/manage/users">목록으로</Link>
      </Button>
      {!isLive() && (
        <p className="text-sm text-muted-foreground">
          예시 데이터입니다. 보관·복원은 서버에 연결해야 처리됩니다.
        </p>
      )}
    </div>
  );
}

/**
 * 없는 값은 '—'로 둔다.
 *
 * 닉네임·이메일·전화는 비어 있을 수 있다 — 카카오 로그인은 이메일 제공을 거부할 수
 * 있고 전화번호도 선택이다. fixture는 늘 채워져 있어서 이 경로가 화면에 없었다.
 */
function Row({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex justify-between gap-4 border-b border-border py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{value === null || value === '' ? <span className="text-muted-foreground">—</span> : value}</dd>
    </div>
  );
}
