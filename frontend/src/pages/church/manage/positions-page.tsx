import { toast } from 'sonner';
import { MANAGE_POSITIONS, type ManagePosition } from '@/features/church/manage-fixtures';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import { ManagePageHeader } from '@/pages/church/manage/manage-page-header';

const columns: Column<ManagePosition>[] = [
  { key: 'name', header: '직책', render: (r) => r.name },
  {
    key: 'authority_level',
    header: '레벨',
    numeric: true,
    render: (r) => r.authority_level,
  },
  {
    key: 'display_order',
    header: '정렬',
    numeric: true,
    render: (r) => r.display_order,
  },
];

export function ManagePositionsPage() {
  return (
    <div className="flex flex-col gap-4">
      <ManagePageHeader
        title="직책 관리"
        description="레벨 100 관리 영역. 저장은 P7 연동."
        actions={
          <Button type="button" onClick={() => toast.message('직책 추가는 P7에서 연결합니다.')}>
            직책 추가
          </Button>
        }
      />
      <DataTable
        caption="직책 목록"
        columns={columns}
        rows={MANAGE_POSITIONS}
        rowKey={(r) => r.id}
      />
    </div>
  );
}
