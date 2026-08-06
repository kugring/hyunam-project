import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { OrderCard } from '@/components/cafe/order-card';
import type { OrderAction, OrderStatus } from '@/components/cafe/order-status';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { ListFilterField, ListFilters } from '@/components/ui/list-filters';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { KEEPER_ORDERS, type KeeperOrder } from '@/jraum/keeper-fixtures';

type StatusFilter = 'ALL' | OrderStatus;

export function KeeperOrdersPage() {
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const [orders, setOrders] = useState<KeeperOrder[]>(KEEPER_ORDERS);
  const [view, setView] = useState<'ready' | 'loading' | 'empty'>('ready');

  const filtered = useMemo(() => {
    if (status === 'ALL') return orders;
    return orders.filter((o) => o.status === status);
  }, [orders, status]);

  function applyAction(id: string, action: OrderAction) {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== id) return o;
        if (action === 'complete') return { ...o, status: 'COMPLETED' };
        if (action === 'cancel') return { ...o, status: 'CANCELLED' };
        if (action === 'refund') return { ...o, status: 'REFUNDED' };
        return o;
      }),
    );
    toast.success(
      action === 'complete' ? '제공 완료로 변경했습니다.' : action === 'cancel' ? '주문을 취소했습니다.' : '환불했습니다.',
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold">주문</h1>
        <p className="mt-1 text-muted-foreground">WAITING · COMPLETED · CANCELLED · REFUNDED</p>
      </div>

      <ListFilters
        actions={
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setView('loading');
                window.setTimeout(() => setView('ready'), 600);
              }}
            >
              로딩 미리보기
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setView(view === 'empty' ? 'ready' : 'empty')}>
              {view === 'empty' ? '목록 복원' : '빈 상태'}
            </Button>
          </div>
        }
      >
        <ListFilterField label="상태">
          <Select value={status} onValueChange={(v) => setStatus(v as StatusFilter)}>
            <SelectTrigger>
              <SelectValue placeholder="상태" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">전체</SelectItem>
              <SelectItem value="WAITING">WAITING</SelectItem>
              <SelectItem value="COMPLETED">COMPLETED</SelectItem>
              <SelectItem value="CANCELLED">CANCELLED</SelectItem>
              <SelectItem value="REFUNDED">REFUNDED</SelectItem>
            </SelectContent>
          </Select>
        </ListFilterField>
      </ListFilters>

      <PageStatus
        status={view === 'loading' ? 'loading' : view === 'empty' || filtered.length === 0 ? 'empty' : 'ready'}
        emptyTitle="주문이 없습니다"
        emptyDescription="필터를 바꾸거나 새 주문을 기다려 주세요."
      >
        <ul className="flex flex-col gap-3">
          {filtered.map((o) => (
            <li key={o.id} className="flex flex-col gap-2">
              <OrderCard
                orderNumber={o.orderNumber}
                status={o.status}
                ordererLabel={o.ordererLabel}
                paymentLabel={o.paymentLabel}
                orderedAt={o.orderedAt}
                total={o.total}
                lines={o.lines}
                onAction={(action) => applyAction(o.id, action)}
              />
              <Button variant="link" size="sm" className="self-start" asChild>
                <Link to={`/jraum/keeper/orders/${o.id}`}>상세 보기</Link>
              </Button>
            </li>
          ))}
        </ul>
      </PageStatus>
    </div>
  );
}
