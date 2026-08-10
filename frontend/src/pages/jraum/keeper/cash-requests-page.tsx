import { useState } from 'react';
import { RequestCountdown, RequestStatusBadge } from '@/components/cafe/request-status';
import { Button } from '@/components/ui/button';
import { PageStatus } from '@/components/feedback/page-status';
import { formatWon } from '@/lib/format';
import { toast } from 'sonner';
import {
  KEEPER_CASH_REQUESTS,
  type CashRequestStatus,
  type KeeperCashRequest,
} from '@/features/jraum/keeper-fixtures';
import { cancelCashRequest, confirmCashReceipt, isLive } from '@/lib/api/resources/keeper';

export function KeeperCashRequestsPage() {
  const [rows, setRows] = useState<KeeperCashRequest[]>(KEEPER_CASH_REQUESTS);
  const [busy, setBusy] = useState<string | null>(null);

  /**
   * 수납 확인·취소.
   *
   * **화면을 먼저 바꾸지 않는다.** 서버가 받아들인 뒤에 바꾼다 — 여기서 낙관적으로
   * 처리하면 5분이 지나 서버가 거절한 요청이 화면에는 '확정'으로 남는다. 손님은
   * 음료를 받고 원장에는 기록이 없는 상태가 제일 나쁘다.
   */
  async function run(
    id: string,
    action: (id: string) => Promise<unknown>,
    next: CashRequestStatus,
    done: string,
  ) {
    setBusy(id);
    try {
      await action(id);
      setRows((prev) => prev.map((row) => (row.id === id ? { ...row, status: next } : row)));
      toast.success(done);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '처리하지 못했습니다.');
    } finally {
      setBusy(null);
    }
  }

  const confirm = (id: string) =>
    void run(id, confirmCashReceipt, 'CONFIRMED', '수납을 확인했습니다. 주문이 확정됩니다.');
  const cancel = (id: string) =>
    void run(id, cancelCashRequest, 'CANCELLED', '현금 요청을 취소했습니다.');

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold">현금 확인</h1>
        <p className="mt-1 text-muted-foreground">5분 가격 보장 · 수납 확인 후에만 주문 확정</p>
        {!isLive() && (
          <p className="mt-2 text-sm text-warning-text">
            예시 데이터입니다. 실제 수납 확인은 서버에 연결해야 처리됩니다.
          </p>
        )}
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
                  <RequestStatusBadge status={r.status} />
                </div>
                <span className="tabular-nums font-semibold">{formatWon(r.total)}</span>
              </div>
              <p className="text-base text-muted-foreground">{r.summary}</p>
              {r.status === 'WAITING' && (
                <>
                  <RequestCountdown expiresAt={r.expiresAt} />
                  {/* 수납 확인은 이 화면에서 가장 자주 누르는 버튼이다. 서서 쓰므로
                      기본 44px보다 키운다 (연출지시서 카페지기 3) */}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="md"
                      className="h-12"
                      disabled={busy === r.id}
                      onClick={() => confirm(r.id)}
                    >
                      현금 확인
                    </Button>
                    <Button
                      size="md"
                      className="h-12"
                      variant="outline"
                      disabled={busy === r.id}
                      onClick={() => cancel(r.id)}
                    >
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
