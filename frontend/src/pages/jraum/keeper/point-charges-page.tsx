import { useState } from 'react';
import { CashRequestCountdown } from '@/components/kiosk/cash-request-countdown';
import { PageStatus } from '@/components/feedback/page-status';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatPoint, formatWon } from '@/lib/format';
import { toast } from 'sonner';
import { cancelPointCharge, completePointCharge, isLive } from '@/lib/api/resources/keeper';
import {
  KEEPER_POINT_CHARGES,
  type KeeperPointCharge,
  type PointChargeStatus,
} from '@/features/jraum/keeper-fixtures';

const VARIANT: Record<PointChargeStatus, 'warning' | 'success' | 'neutral' | 'destructive'> = {
  WAITING: 'warning',
  COMPLETED: 'success',
  CANCELLED: 'neutral',
  EXPIRED: 'destructive',
};

export function KeeperPointChargesPage() {
  const [rows, setRows] = useState<KeeperPointCharge[]>(KEEPER_POINT_CHARGES);
  const [directOpen, setDirectOpen] = useState(false);
  const [accountName, setAccountName] = useState('임재혁');
  const [amount, setAmount] = useState('10000');

  /**
   * 충전 완료·취소.
   *
   * 서버가 받아들인 뒤에 화면을 바꾼다. 5분이 지난 요청은 `EXPIRED`라 서버가 거절하는데,
   * 낙관적으로 처리하면 화면에만 '완료'로 남아 포인트가 들어간 줄 알게 된다.
   */
  async function run(
    id: string,
    action: (id: string) => Promise<unknown>,
    next: 'COMPLETED' | 'CANCELLED',
    done: string,
  ) {
    try {
      await action(id);
      setRows((prev) => prev.map((row) => (row.id === id ? { ...row, status: next } : row)));
      toast.success(done);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '처리하지 못했습니다.');
    }
  }

  const complete = (id: string) =>
    void run(id, completePointCharge, 'COMPLETED', '충전을 완료했습니다.');
  const cancel = (id: string) =>
    void run(id, cancelPointCharge, 'CANCELLED', '충전 요청을 취소했습니다.');

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">충전 요청</h1>
          <p className="mt-1 text-muted-foreground">5분 WAITING만 완료 가능 · 직접 충전 별도</p>
          {!isLive() && (
            <p className="mt-2 text-sm text-warning-text">
              예시 데이터입니다. 실제 충전은 서버에 연결해야 처리됩니다.
            </p>
          )}
        </div>
        <Button size="md" onClick={() => setDirectOpen(true)}>
          직접 충전
        </Button>
      </div>

      <PageStatus status={rows.length === 0 ? 'empty' : 'ready'} emptyTitle="충전 요청이 없습니다">
        <ul className="flex flex-col gap-3">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-lg font-semibold">{r.accountName}</span>
                  <Badge variant={VARIANT[r.status]}>{r.status}</Badge>
                </div>
                <span className="tabular-nums font-semibold">{formatPoint(r.amount)}</span>
              </div>
              {r.status === 'WAITING' && (
                <>
                  <CashRequestCountdown expiresAt={r.expiresAt} />
                  <div className="flex flex-wrap gap-2">
                    <Button size="md" onClick={() => complete(r.id)}>
                      충전 완료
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

      <Dialog open={directOpen} onOpenChange={setDirectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>직접 충전</DialogTitle>
            <DialogDescription>
              카페지기 + LEDGER_ADJUST 권한이 필요합니다. 지금은 fixture만 기록합니다.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="direct-account">계정명</Label>
              <Input id="direct-account" value={accountName} onChange={(e) => setAccountName(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="direct-amount">금액(원)</Label>
              <Input
                id="direct-amount"
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="md" onClick={() => setDirectOpen(false)}>
              취소
            </Button>
            <Button
              size="md"
              onClick={() => {
                const n = Number(amount);
                if (!Number.isFinite(n) || n <= 0) {
                  toast.error('금액을 확인해 주세요.');
                  return;
                }
                setRows((prev) => [
                  {
                    id: String(Date.now()),
                    accountName: accountName || '계정',
                    amount: n,
                    status: 'COMPLETED',
                    createdAt: new Date().toISOString(),
                    expiresAt: new Date().toISOString(),
                  },
                  ...prev,
                ]);
                setDirectOpen(false);
                toast.success(`${formatWon(n)} 직접 충전을 기록했습니다. (fixture)`);
              }}
            >
              충전
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
