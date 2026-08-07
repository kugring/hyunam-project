import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { findManageUser, MANAGE_USERS, type ManageUser } from '@/features/church/manage-fixtures';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { ListFilterField, ListFilters } from '@/components/ui/list-filters';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatKstDateTime } from '@/lib/format';
import { ManagePageHeader } from '@/pages/church/manage/manage-page-header';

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

  const archived = user.deleted_at !== null;

  return (
    <div className="flex flex-col gap-4">
      <ManagePageHeader
        title={user.name}
        description={archived ? '보관됨' : '활성'}
        actions={
          <div className="flex gap-2">
            {archived ? (
              <Button
                type="button"
                onClick={() => toast.success('복원 요청을 기록했습니다(미리보기).')}
              >
                복원
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => toast.message('삭제(보관)는 레벨 100·P7 API 연동 후 연결합니다.')}
              >
                삭제(보관)
              </Button>
            )}
          </div>
        }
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
        <Row
          label="deleted_at"
          value={user.deleted_at ? formatKstDateTime(user.deleted_at) : '—'}
        />
      </dl>
      <Button asChild variant="outline" size="sm">
        <Link to="/church/manage/users">목록으로</Link>
      </Button>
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
