import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatWon } from '@/lib/format';
import {
  KEEPER_CASH_REQUESTS,
  KEEPER_ORDERS,
  KEEPER_POINT_CHARGES,
} from '@/jraum/keeper-fixtures';

export function KeeperDashboardPage() {
  const waitingOrders = KEEPER_ORDERS.filter((o) => o.status === 'WAITING');
  const waitingCash = KEEPER_CASH_REQUESTS.filter((r) => r.status === 'WAITING');
  const waitingCharges = KEEPER_POINT_CHARGES.filter((c) => c.status === 'WAITING');

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">카페지기 대시보드</h1>
        <p className="mt-1 text-muted-foreground">대기 주문·현금 요청·충전 요청 요약 (fixture)</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard
          title="대기 주문"
          count={waitingOrders.length}
          to="/jraum/keeper/orders"
          hint="WAITING"
        />
        <SummaryCard
          title="현금 요청"
          count={waitingCash.length}
          to="/jraum/keeper/cash-requests"
          hint="5분 가격 보장"
        />
        <SummaryCard
          title="충전 요청"
          count={waitingCharges.length}
          to="/jraum/keeper/point-charges"
          hint="WAITING"
        />
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">지금 처리할 주문</h2>
          <Button variant="outline" size="sm" asChild>
            <Link to="/jraum/keeper/orders">전체 보기</Link>
          </Button>
        </div>
        <ul className="flex flex-col gap-2">
          {waitingOrders.slice(0, 3).map((o) => (
            <li key={o.id}>
              <Link
                to={`/jraum/keeper/orders/${o.id}`}
                className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 transition-colors hover:bg-muted"
              >
                <span className="font-medium">
                  {o.ordererLabel} · {o.orderNumber}
                </span>
                <span className="flex items-center gap-2">
                  <Badge variant="brand">{o.paymentLabel}</Badge>
                  <span className="tabular-nums">{formatWon(o.total)}</span>
                </span>
              </Link>
            </li>
          ))}
          {waitingOrders.length === 0 && (
            <p className="text-muted-foreground">대기 중인 주문이 없습니다.</p>
          )}
        </ul>
      </section>
    </div>
  );
}

function SummaryCard({
  title,
  count,
  to,
  hint,
}: {
  title: string;
  count: number;
  to: string;
  hint: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{hint}</CardDescription>
        <CardTitle className="text-base font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex items-end justify-between gap-2">
        <p className="text-3xl font-semibold tabular-nums">{count}</p>
        <Button variant="ghost" size="sm" asChild>
          <Link to={to}>이동</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
