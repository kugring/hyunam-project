import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { OrderCard } from '@/components/cafe/order-card';
import type { OrderAction } from '@/components/cafe/order-status';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { findKeeperOrder, type KeeperOrder } from '@/features/jraum/keeper-fixtures';

export function KeeperOrderDetailPage() {
  const { id } = useParams();
  const initial = id ? findKeeperOrder(id) : undefined;
  const [order, setOrder] = useState<KeeperOrder | undefined>(initial);

  if (!order) {
    return (
      <PageStatus
        status="empty"
        emptyTitle="주문을 찾을 수 없습니다"
        emptyDescription="목록으로 돌아가 다시 선택해 주세요."
        emptyAction={
          <Button variant="outline" size="md" asChild>
            <Link to="/jraum/keeper/orders">주문 목록</Link>
          </Button>
        }
      />
    );
  }

  function onAction(action: OrderAction) {
    setOrder((prev) => {
      if (!prev) return prev;
      if (action === 'complete') return { ...prev, status: 'COMPLETED' };
      if (action === 'cancel') return { ...prev, status: 'CANCELLED' };
      if (action === 'refund') return { ...prev, status: 'REFUNDED' };
      return prev;
    });
    toast.success('주문 상태를 변경했습니다. (fixture)');
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">주문 상세</h1>
          <p className="mt-1 text-muted-foreground">스냅샷 기준 · 승인/거절 UI 없음</p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link to="/jraum/keeper/orders">목록</Link>
        </Button>
      </div>

      <OrderCard
        orderNumber={order.orderNumber}
        status={order.status}
        ordererLabel={order.ordererLabel}
        paymentLabel={order.paymentLabel}
        orderedAt={order.orderedAt}
        total={order.total}
        lines={order.lines}
        onAction={onAction}
      />

      <section className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
        <p>결제: {order.paymentMethod}</p>
        <p>주문 id: {order.id}</p>
        <p className="mt-2">재주문 견적·원장 연결은 P7에서 API로 붙인다.</p>
      </section>
    </div>
  );
}
