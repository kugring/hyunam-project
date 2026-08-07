import { toast } from 'sonner';
import {
  MANAGE_DEPARTMENTS,
  MANAGE_ORG_CATEGORY_LABEL,
  MANAGE_OTHERS,
  type ManageOrgRow,
} from '@/features/church/manage-fixtures';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import { ManagePageHeader } from '@/pages/church/manage/manage-page-header';

const columns: Column<ManageOrgRow>[] = [
  { key: 'name', header: '이름', render: (r) => r.name },
  {
    key: 'category',
    header: '유형',
    render: (r) => MANAGE_ORG_CATEGORY_LABEL[r.category],
  },
  {
    key: 'members',
    header: '구성원',
    numeric: true,
    render: (r) => r.member_count,
  },
];

function OrgManagePage({
  title,
  description,
  rows,
  caption,
}: {
  title: string;
  description: string;
  rows: ManageOrgRow[];
  caption: string;
}) {
  return (
    <div className="flex flex-col gap-4">
      <ManagePageHeader
        title={title}
        description={description}
        actions={
          <Button type="button" onClick={() => toast.message('조직 생성은 P7에서 연결합니다.')}>
            조직 추가
          </Button>
        }
      />
      <DataTable caption={caption} columns={columns} rows={rows} rowKey={(r) => r.id} />
    </div>
  );
}

export function ManageDepartmentsPage() {
  return (
    <OrgManagePage
      title="부서 관리"
      description="Department·구성원 lifecycle 골격."
      rows={MANAGE_DEPARTMENTS}
      caption="부서 관리"
    />
  );
}

export function ManageOthersPage() {
  return (
    <OrgManagePage
      title="기타 조직 관리"
      description="Other·OtherMember 관리. 화면명 기타 조직."
      rows={MANAGE_OTHERS}
      caption="기타 조직 관리"
    />
  );
}
