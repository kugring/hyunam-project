import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatWon } from '@/lib/format';
import {
  KEEPER_CASH_REQUESTS,
  KEEPER_ORDERS,
  KEEPER_POINT_CHARGES,
} from '@/features/jraum/keeper-fixtures';

export function KeeperDashboardPage() {
  const waitingOrders = KEEPER_ORDERS.filter((o) => o.status === 'WAITING');
  const waitingCash = KEEPER_CASH_REQUESTS.filter((r) => r.status === 'WAITING');
  const waitingCharges = KEEPER_POINT_CHARGES.filter((c) => c.status === 'WAITING');

  return (
    <div className="flex flex-col gap-8">
      <div className="border-l-4 border-area-tools pl-4">
        <p className="text-sm font-medium tracking-wide text-area-jraum-text">제이라움 · 카페지기</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">작업 현황</h1>
        <p className="mt-1 text-muted-foreground">제조 대기 · 현금 확인 · 충전 요청</p>
      </div>

      <dl className="grid gap-3 sm:grid-cols-3">
        <SummaryStat
          label="제조 대기"
          count={waitingOrders.length}
          to="/jraum/keeper/orders"
          action="처리"
          hint="WAITING"
          tone="jraum"
        />
        <SummaryStat
          label="현금 확인"
          count={waitingCash.length}
          to="/jraum/keeper/cash-requests"
          action="확인"
          hint="5분 보장"
          tone="cta"
        />
        <SummaryStat
          label="충전 요청"
          count={waitingCharges.length}
          to="/jraum/keeper/point-charges"
          action="처리"
          hint="WAITING"
          tone="tools"
        />
      </dl>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">지금 처리할 주문</h2>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/jraum/keeper/orders">전체</Link>
          </Button>
        </div>
        <ul className="divide-y divide-border border-y border-border">
          {waitingOrders.slice(0, 5).map((o) => (
            <li key={o.id}>
              <Link
                to={`/jraum/keeper/orders/${o.id}`}
                className="flex items-center justify-between gap-3 py-3.5 transition-colors hover:bg-muted/40"
              >
                <span className="min-w-0">
                  <span className="font-medium">
                    {o.ordererLabel} · {o.orderNumber}
                  </span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">{o.paymentLabel}</span>
                </span>
                <span className="flex shrink-0 items-center gap-3 text-sm">
                  <span className="tabular-nums text-muted-foreground">{formatWon(o.total)}</span>
                  <Badge variant="brand">제조</Badge>
                </span>
              </Link>
            </li>
          ))}
          {waitingOrders.length === 0 && (
            <li className="py-4 text-muted-foreground">대기 중인 주문이 없습니다.</li>
          )}
        </ul>
      </section>
    </div>
  );
}

function SummaryStat({
  label,
  count,
  to,
  action,
  hint,
  tone,
}: {
  label: string;
  count: number;
  to: string;
  action: string;
  hint: string;
  tone: 'jraum' | 'cta' | 'tools';
}) {
  const accent =
    tone === 'jraum'
      ? 'border-l-area-jraum'
      : tone === 'cta'
        ? 'border-l-cta'
        : 'border-l-area-tools';

  return (
    <Link
      to={to}
      className={`flex flex-col gap-2 rounded-2xl border-l-4 ${accent} bg-muted/35 px-4 py-4 transition-colors hover:bg-muted/55`}
    >
      <dt className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>{label}</span>
        <span className="text-xs">{hint}</span>
      </dt>
      <dd className="flex items-end justify-between gap-2">
        <span className="text-3xl font-semibold tabular-nums">{count}</span>
        <span className="pb-0.5 text-sm font-medium text-foreground">{action}</span>
      </dd>
    </Link>
  );
}
