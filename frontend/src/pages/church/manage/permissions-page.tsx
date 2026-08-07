import { toast } from 'sonner';
import { MANAGE_PERMISSIONS, type ManagePermission } from '@/features/church/manage-fixtures';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import { ManagePageHeader } from '@/pages/church/manage/manage-page-header';

const columns: Column<ManagePermission>[] = [
  { key: 'user', header: '대상', render: (r) => r.user_name },
  {
    key: 'code',
    header: '권한',
    render: (r) => <span className="font-mono text-sm">{r.permission_code}</span>,
  },
  { key: 'scope', header: '범위', render: (r) => r.scope },
  { key: 'by', header: '부여자', render: (r) => r.granted_by },
];

export function ManagePermissionsPage() {
  return (
    <div className="flex flex-col gap-4">
      <ManagePageHeader
        title="미디어 위임 관리"
        description="보유 범위 내 MANUAL 위임(fixture)."
        actions={
          <Button type="button" onClick={() => toast.message('위임 부여는 P7에서 연결합니다.')}>
            위임 부여
          </Button>
        }
      />
      <DataTable
        caption="권한 위임 목록"
        columns={columns}
        rows={MANAGE_PERMISSIONS}
        rowKey={(r) => r.id}
      />
    </div>
  );
}
