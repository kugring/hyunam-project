import { DataTable, type Column } from '@/components/ui/data-table';
import { formatKstDateTime } from '@/lib/format';
import { KEEPER_AUDIT, type AuditRow } from '@/features/jraum/keeper-catalog-fixtures';

const columns: Column<AuditRow>[] = [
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

export function KeeperAuditPage() {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold">감사 로그</h1>
        <p className="mt-1 text-muted-foreground">읽기 전용 · 관리 행위·원장 정정 (fixture)</p>
      </div>
      <DataTable caption="감사 로그" columns={columns} rows={KEEPER_AUDIT} rowKey={(r) => r.id} />
    </div>
  );
}
