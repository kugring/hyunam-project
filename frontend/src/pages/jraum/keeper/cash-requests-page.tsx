import { useState } from 'react';
import { CashRequestCountdown } from '@/components/kiosk/cash-request-countdown';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageStatus } from '@/components/feedback/page-status';
import { formatWon } from '@/lib/format';
import { toast } from 'sonner';
import {
  KEEPER_CASH_REQUESTS,
  type CashRequestStatus,
  type KeeperCashRequest,
} from '@/features/jraum/keeper-fixtures';

const STATUS_VARIANT: Record<CashRequestStatus, 'warning' | 'success' | 'neutral' | 'destructive'> = {
  WAITING: 'warning',
  CONFIRMED: 'success',
  CANCELLED: 'neutral',
  EXPIRED: 'destructive',
};

export function KeeperCashRequestsPage() {
  const [rows, setRows] = useState<KeeperCashRequest[]>(KEEPER_CASH_REQUESTS);

  function confirm(id: string) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'CONFIRMED' } : r)));
    toast.message('현금 수납을 확인했습니다 — 예시 화면이라 서버에 저장되지 않습니다.');
  }

  function cancel(id: string) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'CANCELLED' } : r)));
    toast.message('현금 요청을 취소했습니다 — 예시 화면이라 서버에 저장되지 않습니다.');
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold">현금 확인</h1>
        <p className="mt-1 text-muted-foreground">5분 가격 보장 · 수납 확인 후에만 주문 확정</p>
      </div>

      <PageStatus
        status={rows.length === 0 ? 'empty' : 'ready'}
        emptyTitle="현금 요청이 없습니다"
      >
        <ul className="flex flex-col gap-3">
          {rows.map((r) => (
            <li
              key={r.id}
              className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-lg font-semibold">{r.callName}</span>
                  <Badge variant={STATUS_VARIANT[r.status]}>{r.status}</Badge>
                </div>
                <span className="tabular-nums font-semibold">{formatWon(r.total)}</span>
              </div>
              <p className="text-base text-muted-foreground">{r.summary}</p>
              {r.status === 'WAITING' && (
                <>
                  <CashRequestCountdown expiresAt={r.expiresAt} />
                  <div className="flex flex-wrap gap-2">
                    <Button size="md" onClick={() => confirm(r.id)}>
                      현금 확인
                    </Button>
                    <Button size="md" variant="outline" onClick={() => cancel(r.id)}>
                      취소
                    </Button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      </PageStatus>
    </div>
  );
}
