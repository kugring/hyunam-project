import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { CHOIRS, PRAISES } from '@/features/worship/worship-fixtures';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import { EntityMark } from '@/components/worship/entity-mark';
import { SurfacePanel } from '@/components/worship/surface-panel';
import { WorshipPage } from '@/pages/worship/worship-layout';

type OrgRow = { id: string; name: string; description: string; href: string };

const columns: Column<OrgRow>[] = [
  {
    key: 'name',
    header: '이름',
    render: (r) => (
      <Link
        to={r.href}
        className="inline-flex items-center gap-3 font-medium text-area-worship-text underline-offset-4 hover:underline"
      >
        <EntityMark label={r.name} className="size-8 rounded-lg text-xs" />
        {r.name}
      </Link>
    ),
  },
  {
    key: 'description',
    header: '설명',
    render: (r) => (
      <span className="text-muted-foreground">{r.description.trim() || '—'}</span>
    ),
  },
];

export function WorshipManagePraisesPage() {
  const rows: OrgRow[] = PRAISES.map((o) => ({
    id: o.id,
    name: o.name,
    description: o.description,
    href: `/worship/praises/${o.id}`,
  }));

  return (
    <WorshipPage
      eyebrow="관리"
      title="찬양팀 관리"
      description="ORG_MANAGE Praise scope로 팀을 열고 구성원을 관리합니다."
      actions={
        <Button
          type="button"
          variant="worship"
          className="shadow-raised"
          onClick={() => toast.message('찬양팀 생성은 P7에서 연결합니다.')}
        >
          팀 추가
        </Button>
      }
    >
      <SurfacePanel className="p-2 sm:p-3">
        <DataTable caption="찬양팀" columns={columns} rows={rows} rowKey={(r) => r.id} />
      </SurfacePanel>
    </WorshipPage>
  );
}

export function WorshipManageChoirsPage() {
  const rows: OrgRow[] = CHOIRS.map((o) => ({
    id: o.id,
    name: o.name,
    description: o.description,
    href: `/worship/choirs/${o.id}`,
  }));

  return (
    <WorshipPage
      eyebrow="관리"
      title="성가대 관리"
      description="ORG_MANAGE Choir scope로 팀을 열고 구성원을 관리합니다."
      actions={
        <Button
          type="button"
          variant="worship"
          className="shadow-raised"
          onClick={() => toast.message('성가대 생성은 P7에서 연결합니다.')}
        >
          성가대 추가
        </Button>
      }
    >
      <SurfacePanel className="p-2 sm:p-3">
        <DataTable caption="성가대" columns={columns} rows={rows} rowKey={(r) => r.id} />
      </SurfacePanel>
    </WorshipPage>
  );
}
