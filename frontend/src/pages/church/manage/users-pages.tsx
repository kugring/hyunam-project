import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { findManageUser, MANAGE_USERS, type ManageUser } from '@/features/church/manage-fixtures';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { ListFilterField, ListFilters } from '@/components/ui/list-filters';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatKstDateTime } from '@/lib/format';
import { ManagePageHeader } from '@/pages/church/manage/manage-page-header';
import { archiveUser, isLive, restoreUser } from '@/lib/api/resources/church-admin';

type Scope = 'ACTIVE' | 'DELETED' | 'ALL';

const columns: Column<ManageUser>[] = [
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

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return MANAGE_USERS.filter((u) => {
      if (scope === 'ACTIVE' && u.deleted_at) return false;
      if (scope === 'DELETED' && !u.deleted_at) return false;
      if (!needle) return true;
      return (
        u.name.toLowerCase().includes(needle) ||
        u.email.toLowerCase().includes(needle) ||
        u.nickname.toLowerCase().includes(needle)
      );
    });
  }, [q, scope]);

  return (
    <div className="flex flex-col gap-4">
      <ManagePageHeader title="사용자" description="직책·연락처·소속. 사용 여부는 deleted_at만." />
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
    </div>
  );
}

export function ManageUserDetailPage() {
  const { id } = useParams();
  const user = findManageUser(id);
  // 조회는 fixture 그대로다. 보관·복원 결과만 로컬에 반영한다 —
  // 낙관적 갱신이 아니라 서버가 받아들인 **뒤에** 바꾼다 (P7-10b 교훈).
  const [deletedAt, setDeletedAt] = useState<string | null>(user?.deleted_at ?? null);
  const [confirmingArchive, setConfirmingArchive] = useState(false);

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
        <Row label="소속" value={user.orgs.length ? user.orgs.join(', ') : '없음'} />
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

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-border py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
