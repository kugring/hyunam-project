import { toast } from 'sonner';
import {
  MANAGE_BULLETINS,
  MANAGE_COMMUNITY,
  MANAGE_GALLERIES,
  MANAGE_MEDIA,
  MANAGE_NOTICES,
  MANAGE_RESOURCES,
  type ManageContentRow,
} from '@/features/church/manage-fixtures';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import { formatKstDateTime } from '@/lib/format';
import { ManagePageHeader } from '@/pages/church/manage/manage-page-header';

const columns: Column<ManageContentRow>[] = [
  { key: 'title', header: '제목', render: (r) => r.title },
  { key: 'status', header: '상태', render: (r) => r.status_label },
  {
    key: 'updated',
    header: '갱신',
    render: (r) => <span className="text-muted-foreground">{formatKstDateTime(r.updated_at)}</span>,
  },
];

function ContentManagePage({
  title,
  description,
  rows,
  caption,
}: {
  title: string;
  description: string;
  rows: ManageContentRow[];
  caption: string;
}) {
  return (
    <div className="flex flex-col gap-4">
      <ManagePageHeader
        title={title}
        description={description}
        actions={
          <Button type="button" onClick={() => toast.message('등록·수정은 P7 API 연동 후 연결합니다.')}>
            등록
          </Button>
        }
      />
      <DataTable caption={caption} columns={columns} rows={rows} rowKey={(r) => r.id} />
    </div>
  );
}

export function ManageNoticesPage() {
  return (
    <ContentManagePage
      title="공지 관리"
      description="공개 공지 게시·보관 골격."
      rows={MANAGE_NOTICES}
      caption="공지 관리"
    />
  );
}

export function ManageCommunityPage() {
  return (
    <ContentManagePage
      title="자유게시판 관리"
      description="게시글 보관·복원 골격."
      rows={MANAGE_COMMUNITY}
      caption="자유게시판 관리"
    />
  );
}

export function ManageBulletinsPage() {
  return (
    <ContentManagePage
      title="주보 관리"
      description="주보 파일 등록 골격."
      rows={MANAGE_BULLETINS}
      caption="주보 관리"
    />
  );
}

export function ManageMediaPage() {
  return (
    <ContentManagePage
      title="설교·특별집회 관리"
      description="ChurchMedia 유형별 관리."
      rows={MANAGE_MEDIA}
      caption="미디어 관리"
    />
  );
}

export function ManageResourcesPage() {
  return (
    <ContentManagePage
      title="자료실 관리"
      description="전교인 자료 파일 관리."
      rows={MANAGE_RESOURCES}
      caption="자료실 관리"
    />
  );
}

export function ManageGalleriesPage() {
  return (
    <ContentManagePage
      title="갤러리 관리"
      description="앨범·사진 집합체 관리."
      rows={MANAGE_GALLERIES}
      caption="갤러리 관리"
    />
  );
}
