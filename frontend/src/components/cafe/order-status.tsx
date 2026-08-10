import { Check, Clock, RotateCcw, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

/*
 * OrderStatusBadge / OrderActionBar
 * 기준 문서: 현암교회-컴포넌트.md §3 · 현암교회-디자인UX검토.md §3
 *
 * 상태는 정확히 넷이다. 승인·거절·환불 취소는 존재하지 않는다.
 * 어떤 상태에서 어떤 동작이 가능한지를 데이터로 고정해, 화면마다 조건문을
 * 다시 쓰다가 없는 동작이 새어 나오는 일을 막는다.
 */

export type OrderStatus = 'WAITING' | 'COMPLETED' | 'CANCELLED' | 'REFUNDED';

const STATUS_META: Record<OrderStatus, { label: string; variant: 'warning' | 'success' | 'neutral' | 'info'; Icon: typeof Clock }> = {
  WAITING: { label: '제조 대기', variant: 'warning', Icon: Clock },
  COMPLETED: { label: '제공 완료', variant: 'success', Icon: Check },
  CANCELLED: { label: '취소됨', variant: 'neutral', Icon: X },
  REFUNDED: { label: '환불됨', variant: 'info', Icon: RotateCcw },
};

/** 상태별로 허용되는 동작. 여기 없는 동작은 UI에 나타나지 않는다. */
export const ALLOWED_ACTIONS: Record<OrderStatus, readonly OrderAction[]> = {
  WAITING: ['complete', 'cancel'],
  COMPLETED: ['refund'],
  CANCELLED: [],
  REFUNDED: [],
};

export type OrderAction = 'complete' | 'cancel' | 'refund';

const ACTION_LABEL: Record<OrderAction, string> = {
  complete: '제공 완료',
  cancel: '주문 취소',
  refund: '환불',
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const { label, variant, Icon } = STATUS_META[status];
  return (
    <Badge variant={variant}>
      <Icon aria-hidden="true" />
      {label}
    </Badge>
  );
}

export function OrderActionBar({
  status,
  onAction,
  disabled = false,
}: {
  status: OrderStatus;
  onAction: (action: OrderAction) => void;
  disabled?: boolean;
}) {
  const actions = ALLOWED_ACTIONS[status];
  if (actions.length === 0) {
    return <p className="text-sm text-muted-foreground">이 상태에서는 변경할 수 있는 작업이 없습니다.</p>;
  }

  return (
    // 「제공 완료」는 카페지기가 하루에 가장 많이 누르는 버튼이고, 서서 쓴다.
    // 기본 44px보다 키운다 (연출지시서 카페지기 3 · J-07e)
    <div className="flex flex-wrap gap-2">
      {actions.map((action) => (
        <Button
          key={action}
          size="md"
          className="h-12"
          variant={action === 'complete' ? 'primary' : action === 'cancel' ? 'outline' : 'destructive'}
          onClick={() => onAction(action)}
          disabled={disabled}
        >
          {ACTION_LABEL[action]}
        </Button>
      ))}
    </div>
  );
}
