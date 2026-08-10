import { DataTable, type Column } from '@/components/ui/data-table';
import { useMediaQuery } from '@/lib/use-media-query';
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
  // 넓은 화면에서는 모든 열이 보이므로 펼침이 필요 없다.
  // renderExpanded는 함수 존재만으로 열이 생기니 prop 자체를 넘기지 않는다.
  const isNarrow = useMediaQuery('(max-width: 767px)');

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold">감사 로그</h1>
        <p className="mt-1 text-muted-foreground">읽기 전용 · 관리 행위·원장 정정 (fixture)</p>
      </div>
      {/* 폰에서는 「행위자·동작」만 남기고 시각·대상은 행을 펼쳐서 본다 (K6).
          4열을 가로로 미는 것보다 요약 2열 + 펼침이 한 손 조작에 맞다. */}
      <DataTable
        caption="감사 로그"
        columns={columns}
        rows={KEEPER_AUDIT}
        rowKey={(r) => r.id}
        mobileHiddenColumnKeys={['at', 'target']}
        expandLabel={(r) => `${r.actor} ${r.action} 상세`}
        renderExpanded={
          isNarrow
            ? (r) => (
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  <dt className="text-muted-foreground">시각</dt>
                  <dd className="tabular-nums">{formatKstDateTime(r.at)}</dd>
                  <dt className="text-muted-foreground">대상</dt>
                  <dd>{r.target}</dd>
                </dl>
              )
            : undefined
        }
      />
    </div>
  );
}
