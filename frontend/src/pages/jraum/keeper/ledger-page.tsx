import { LedgerAmount } from '@/components/cafe/ledger-amount';
import { DataTable, type Column } from '@/components/ui/data-table';
import { ListFilterField, ListFilters } from '@/components/ui/list-filters';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatKstDateTime } from '@/lib/format';
import { useMediaQuery } from '@/lib/use-media-query';
import { useMemo, useState } from 'react';
import { KEEPER_LEDGER, type LedgerRow } from '@/features/jraum/keeper-fixtures';

type SourceFilter = 'ALL' | string;

export function KeeperLedgerPage() {
  const [source, setSource] = useState<SourceFilter>('ALL');
  /*
   * 폰에서는 「내용·금액」만 남기고 시각·source는 행을 펼쳐서 본다 (K6).
   * `renderExpanded`는 함수 존재만으로 펼침 열이 생기므로, 넓은 화면에서는
   * null을 반환하는 게 아니라 prop 자체를 넘기지 않아야 빈 열이 안 남는다.
   */
  const isNarrow = useMediaQuery('(max-width: 767px)');

  const rows = useMemo(() => {
    if (source === 'ALL') return KEEPER_LEDGER;
    return KEEPER_LEDGER.filter((r) => r.source === source);
  }, [source]);

  const columns: Column<LedgerRow>[] = [
    {
      key: 'at',
      header: '시각',
      render: (r) => <span className="text-muted-foreground">{formatKstDateTime(r.at)}</span>,
    },
    { key: 'label', header: '내용', render: (r) => r.label },
    {
      key: 'source',
      header: 'source',
      render: (r) => <span className="font-mono text-sm">{r.source}</span>,
    },
    {
      key: 'amount',
      header: '금액',
      numeric: true,
      render: (r) => <LedgerAmount amount={r.amount} />,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold">원장</h1>
        <p className="mt-1 text-muted-foreground">불변 복식 원장 · 화면에서 잔액을 고치지 않습니다</p>
      </div>

      <DataTable
        caption="원장 거래"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        emptyMessage="표시할 거래가 없습니다."
        mobileHiddenColumnKeys={['at', 'source']}
        expandLabel={(r) => `${r.label} 상세`}
        renderExpanded={
          isNarrow
            ? (r) => (
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  <dt className="text-muted-foreground">시각</dt>
                  <dd className="tabular-nums">{formatKstDateTime(r.at)}</dd>
                  <dt className="text-muted-foreground">source</dt>
                  <dd className="font-mono">{r.source}</dd>
                </dl>
              )
            : undefined
        }
        toolbar={
          <ListFilters>
            <ListFilterField label="source">
              <Select value={source} onValueChange={setSource}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">전체</SelectItem>
                  <SelectItem value="POINT_CHARGE">POINT_CHARGE</SelectItem>
                  <SelectItem value="CAFE_ORDER">CAFE_ORDER</SelectItem>
                  <SelectItem value="LEDGER_ADJUST">LEDGER_ADJUST</SelectItem>
                </SelectContent>
              </Select>
            </ListFilterField>
          </ListFilters>
        }
      />
    </div>
  );
}
