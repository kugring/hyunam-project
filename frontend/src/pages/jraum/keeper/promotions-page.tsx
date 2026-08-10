import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import { ListFilterField, ListFilters } from '@/components/ui/list-filters';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatKstDateTime } from '@/lib/format';
import { toast } from 'sonner';
import { archivePromotion, isLive, restorePromotion } from '@/lib/api/resources/keeper';
import { KEEPER_PROMOTIONS, type KeeperPromotion } from '@/features/jraum/keeper-catalog-fixtures';

type Filter = 'ACTIVE' | 'DELETED' | 'ALL';

export function KeeperPromotionsPage() {
  const [rows, setRows] = useState<KeeperPromotion[]>(KEEPER_PROMOTIONS);
  const [filter, setFilter] = useState<Filter>('ACTIVE');

  const visible = rows.filter((r) => {
    if (filter === 'ALL') return true;
    if (filter === 'DELETED') return r.deleted;
    return !r.deleted;
  });

  const columns: Column<KeeperPromotion>[] = [
    {
      key: 'name',
      header: '이름',
      render: (r) => (
        <span className="flex items-center gap-2">
          {r.name}
          {r.deleted && <Badge variant="neutral">보관</Badge>}
        </span>
      ),
    },
    { key: 'summary', header: '요약', render: (r) => r.summary },
    {
      key: 'period',
      header: '기간',
      render: (r) => (
        <span className="text-sm text-muted-foreground">
          {formatKstDateTime(r.startsAt)} ~ {formatKstDateTime(r.endsAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '작업',
      render: (r) =>
        r.deleted ? (
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              try {
                await restorePromotion(r.id);
                setRows((prev) => prev.map((p) => (p.id === r.id ? { ...p, deleted: false } : p)));
                toast.success('프로모션을 복원했습니다.');
              } catch (error) {
                toast.error(error instanceof Error ? error.message : '복원하지 못했습니다.');
              }
            }}
          >
            복원
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              try {
                await archivePromotion(r.id);
                setRows((prev) => prev.map((p) => (p.id === r.id ? { ...p, deleted: true } : p)));
                toast.success('프로모션을 보관했습니다.');
              } catch (error) {
                toast.error(error instanceof Error ? error.message : '보관하지 못했습니다.');
              }
            }}
          >
            삭제
          </Button>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold">프로모션</h1>
        {!isLive() && (
          <p className="mt-2 text-sm text-warning-text">
            예시 데이터입니다. 보관·복원은 서버에 연결해야 반영됩니다.
          </p>
        )}
        <p className="mt-1 text-muted-foreground">조건·혜택·기간 · soft-delete</p>
      </div>
      <DataTable
        caption="프로모션 목록"
        columns={columns}
        rows={visible}
        rowKey={(r) => r.id}
        toolbar={
          <ListFilters>
            <ListFilterField label="상태">
              <Select value={filter} onValueChange={(v) => setFilter(v as Filter)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">활성</SelectItem>
                  <SelectItem value="DELETED">보관</SelectItem>
                  <SelectItem value="ALL">전체</SelectItem>
                </SelectContent>
              </Select>
            </ListFilterField>
          </ListFilters>
        }
      />
    </div>
  );
}
