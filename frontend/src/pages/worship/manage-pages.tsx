import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { CHOIRS, PRAISES } from '@/features/worship/worship-fixtures';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import { WorshipPage } from '@/pages/worship/worship-layout';

type OrgRow = { id: string; name: string; member_count: number; href: string };

const columns: Column<OrgRow>[] = [
  {
    key: 'name',
    header: '이름',
    render: (r) => (
      <Link to={r.href} className="font-medium text-primary underline-offset-4 hover:underline">
        {r.name}
      </Link>
    ),
  },
  {
    key: 'members',
    header: '구성원',
    numeric: true,
    render: (r) => <span className="tabular-nums">{r.member_count}</span>,
  },
];

export function WorshipManagePraisesPage() {
  const rows: OrgRow[] = PRAISES.map((o) => ({
    id: o.id,
    name: o.name,
    member_count: o.member_count,
    href: `/worship/praises/${o.id}`,
  }));

  return (
    <WorshipPage
      title="찬양팀 관리"
      description="ORG_MANAGE Praise scope 골격."
      actions={
        <Button type="button" onClick={() => toast.message('찬양팀 생성은 P7에서 연결합니다.')}>
          팀 추가
        </Button>
      }
    >
      <DataTable caption="찬양팀" columns={columns} rows={rows} rowKey={(r) => r.id} />
    </WorshipPage>
  );
}

export function WorshipManageChoirsPage() {
  const rows: OrgRow[] = CHOIRS.map((o) => ({
    id: o.id,
    name: o.name,
    member_count: o.member_count,
    href: `/worship/choirs/${o.id}`,
  }));

  return (
    <WorshipPage
      title="성가대 관리"
      description="ORG_MANAGE Choir scope 골격."
      actions={
        <Button type="button" onClick={() => toast.message('성가대 생성은 P7에서 연결합니다.')}>
          성가대 추가
        </Button>
      }
    >
      <DataTable caption="성가대" columns={columns} rows={rows} rowKey={(r) => r.id} />
    </WorshipPage>
  );
}
