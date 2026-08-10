import { cn } from '@/lib/utils';
import { formatKstDateTime, formatWon } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { OrderActionBar, OrderStatusBadge, type OrderAction, type OrderStatus } from '@/components/cafe/order-status';
import { TemperatureBadge, type Temperature } from '@/components/kiosk/temperature-badge';

/*
 * OrderCard — 시안 ⑤의 주문 카드
 *
 * 스냅샷 규칙 (현암교회-디자인UX검토.md §3)
 *   주문 상세는 현재 메뉴가 아니라 주문 당시 스냅샷 이름·옵션·금액을 보여 준다.
 *   그래서 props는 메뉴 id가 아니라 이미 스냅샷된 문자열을 받는다.
 *   현재 메뉴를 조회해 이름을 채우면 과거 주문이 소급 변경되어 보인다.
 */

export type OrderSnapshotLine = {
  id: string;
  /** 주문 당시 메뉴 이름 스냅샷 */
  nameSnapshot: string;
  /** 주문 당시 옵션 요약 스냅샷 */
  optionSummarySnapshot?: string;
  temperature?: Temperature;
  quantity: number;
};

export type OrderCardProps = {
  orderNumber: string;
  status: OrderStatus;
  /** 포인트 결제는 주문자 표시, 현금은 호출명 */
  ordererLabel: string;
  paymentLabel: string;
  orderedAt: string | Date;
  total: number;
  lines: OrderSnapshotLine[];
  onAction: (action: OrderAction) => void;
  pending?: boolean;
  className?: string;
};

export function OrderCard({
  orderNumber,
  status,
  ordererLabel,
  paymentLabel,
  orderedAt,
  total,
  lines,
  onAction,
  pending,
  className,
}: OrderCardProps) {
  const cups = lines.reduce((sum, l) => sum + l.quantity, 0);

  return (
    <article className={cn('flex flex-col gap-3 rounded-lg border border-border bg-card p-4 text-card-foreground', className)}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-md font-semibold">{ordererLabel}</span>
          <Badge variant="brand">{paymentLabel}</Badge>
          <OrderStatusBadge status={status} />
        </div>
        <span className="text-sm text-muted-foreground">
          {orderNumber} · {formatKstDateTime(orderedAt)}
        </span>
      </header>

      <Separator />

      <ul className="flex flex-col gap-2">
        {lines.map((line) => (
          <li key={line.id} className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="truncate text-base">{line.nameSnapshot}</span>
              {line.temperature && <TemperatureBadge temperature={line.temperature} />}
              {line.optionSummarySnapshot && (
                <span className="text-sm text-muted-foreground">{line.optionSummarySnapshot}</span>
              )}
            </div>
            <span className="shrink-0 text-base font-semibold">{line.quantity}잔</span>
          </li>
        ))}
      </ul>

      <Separator />

      <footer className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-base text-muted-foreground">
          총 {cups}잔 · {formatWon(total)}
        </span>
        <OrderActionBar status={status} onAction={onAction} disabled={pending} />
      </footer>
    </article>
  );
}
