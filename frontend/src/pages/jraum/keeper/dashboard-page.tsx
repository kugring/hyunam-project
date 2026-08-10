import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Coins, Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatWon } from '@/lib/format';
import {
  KEEPER_CASH_REQUESTS,
  KEEPER_ORDERS,
  KEEPER_POINT_CHARGES,
} from '@/features/jraum/keeper-fixtures';
import { cn } from '@/lib/utils';

/*
 * 카페지기 홈 = 만료 큐 (J-07c · DEFER P6-18 T-OpsDashboard)
 *
 * 이전에는 카운트 3장을 같은 무게로 보여 줬다. "3건"은 무엇을 **먼저** 할지
 * 알려주지 않는다. 이 도메인의 축은 개수가 아니라 **만료**다 — 현금 요청과
 * 충전 요청 둘 다 5분이 지나면 EXPIRED가 되고 손님은 처음부터 다시 주문한다.
 *
 * 그래서 두 종류를 한 줄로 합쳐 `expiresAt` 오름차순으로 세운다. 화면 맨 위가
 * 항상 "지금 놓치면 안 되는 것"이다. 제조 대기는 만료가 없으므로 아래에 둔다.
 */

/** 이 시간 이하로 남으면 임박 취급 — 매장에서 뛰어야 하는 구간 */
const URGENT_MS = 90_000;

type QueueRow = {
  id: string;
  kind: 'cash' | 'charge';
  label: string;
  amount: number;
  expiresAt: string;
  to: string;
};

function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

function remainingLabel(ms: number): string {
  if (ms <= 0) return '만료됨';
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${m}:${String(s).padStart(2, '0')} 남음`;
}

export function KeeperDashboardPage() {
  const now = useNow();

  const waitingOrders = KEEPER_ORDERS.filter((o) => o.status === 'WAITING');

  const queue: QueueRow[] = [
    ...KEEPER_CASH_REQUESTS.filter((r) => r.status === 'WAITING').map((r) => ({
      id: `cash-${r.id}`,
      kind: 'cash' as const,
      label: r.callName,
      amount: r.total,
      expiresAt: r.expiresAt,
      to: '/jraum/keeper/cash-requests',
    })),
    ...KEEPER_POINT_CHARGES.filter((c) => c.status === 'WAITING').map((c) => ({
      id: `charge-${c.id}`,
      kind: 'charge' as const,
      label: c.accountName,
      amount: c.amount,
      expiresAt: c.expiresAt,
      to: '/jraum/keeper/point-charges',
    })),
  ].sort((a, b) => new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime());

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <p className="text-sm font-medium tracking-wide text-area-jraum-text">제이라움 · 카페지기</p>
        <h1 className="text-2xl font-semibold tracking-tight">작업 현황</h1>
        <p className="text-muted-foreground">
          {queue.length > 0
            ? '만료가 가까운 순서입니다. 위에서부터 처리하세요.'
            : '기다리는 요청이 없습니다.'}
        </p>
      </header>

      <section className="flex flex-col gap-3" aria-labelledby="keeper-queue-title">
        <div className="flex items-center justify-between gap-2">
          <h2 id="keeper-queue-title" className="text-base font-semibold">
            시간이 걸린 요청
          </h2>
          <span className="text-sm text-muted-foreground">5분 안에 처리</span>
        </div>

        {queue.length === 0 ? (
          <p className="rounded-xl border border-border bg-card px-4 py-6 text-center text-muted-foreground">
            현금·충전 요청이 없습니다.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {queue.map((row) => {
              const left = new Date(row.expiresAt).getTime() - now;
              const urgent = left <= URGENT_MS;
              const expired = left <= 0;
              const Icon = row.kind === 'cash' ? Coins : Wallet;
              return (
                <li key={row.id}>
                  <Link
                    to={row.to}
                    className={cn(
                      'flex items-center gap-3 rounded-xl border px-4 py-3.5 transition-colors',
                      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                      // 임박은 색만이 아니라 면·보더·문구로 함께 알린다 (D5)
                      expired
                        ? 'border-border bg-muted/50 opacity-70'
                        : urgent
                          ? 'border-destructive-border bg-destructive-bg hover:bg-destructive-bg/80'
                          : 'border-border bg-card hover:bg-muted/50',
                    )}
                  >
                    <Icon
                      className={cn('size-5 shrink-0', urgent && !expired && 'text-destructive-text')}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">
                        {row.kind === 'cash' ? '현금 수납' : '포인트 충전'} · {row.label}
                      </span>
                      <span className="mt-0.5 block text-sm text-muted-foreground tabular-nums">
                        {formatWon(row.amount)}
                      </span>
                    </span>
                    <span
                      className={cn(
                        'shrink-0 text-sm font-semibold tabular-nums',
                        expired
                          ? 'text-muted-foreground'
                          : urgent
                            ? 'text-destructive-text'
                            : 'text-foreground',
                      )}
                    >
                      {remainingLabel(left)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="keeper-orders-title">
        <div className="flex items-center justify-between gap-2">
          <h2 id="keeper-orders-title" className="text-base font-semibold">
            제조 대기
          </h2>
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
