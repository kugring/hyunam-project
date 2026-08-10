import { MANAGE_AUDIT, type ManageAuditRow } from '@/features/church/manage-fixtures';
import { DataTable, type Column } from '@/components/ui/data-table';
import { formatKstDateTime } from '@/lib/format';
import { ManagePageHeader } from '@/pages/church/manage/manage-page-header';

const columns: Column<ManageAuditRow>[] = [
  {
    key: 'at',
    header: '시각',
    render: (r) => <span className="text-muted-foreground">{formatKstDateTime(r.at)}</span>,
  },
  { key: 'actor', header: '행위자', render: (r) => r.actor },
  {
    key: 'action',
    header: '동작',
    render: (r) => <span className="font-mono text-sm">{r.action}</span>,
  },
  { key: 'target', header: '대상', render: (r) => r.target },
];

export function ManageAuditPage() {
  return (
    <div className="flex flex-col gap-4">
      <ManagePageHeader title="감사 로그" description="읽기 전용 관리 행위 기록(fixture)." />
      <DataTable caption="감사 로그" columns={columns} rows={MANAGE_AUDIT} rowKey={(r) => r.id} />
      <p className="text-sm text-muted-foreground">
        예시 데이터입니다. 감사 로그 조회 API가 아직 없어 화면 골격만 있습니다.
      </p>
    </div>
  );
}
