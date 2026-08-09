import { useMemo, useState } from 'react';
import { CafeAccountForm, type CafeAccountFormValue } from '@/components/cafe/cafe-account-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ListFilterField, ListFilters } from '@/components/ui/list-filters';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatPoint } from '@/lib/format';
import { toast } from 'sonner';
import { archiveCafeAccount, isLive, restoreCafeAccount } from '@/lib/api/resources/keeper';
import { KEEPER_ACCOUNTS, type KeeperAccount } from '@/features/jraum/keeper-fixtures';

type KindFilter = 'ALL' | 'PERSONAL' | 'GROUP' | 'DELETED';

export function KeeperAccountsPage() {
  const [accounts, setAccounts] = useState<KeeperAccount[]>(KEEPER_ACCOUNTS);
  const [kind, setKind] = useState<KindFilter>('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<CafeAccountFormValue>({
    name: '',
    nickname: '',
    email: '',
    phoneNumber: '',
    positionId: 'member',
    pin: '',
    isBarista: false,
  });

  const rows = useMemo(() => {
    return accounts.filter((a) => {
      if (kind === 'DELETED') return a.deleted;
      if (a.deleted) return false;
      if (kind === 'ALL') return true;
      return a.kind === kind;
    });
  }, [accounts, kind]);

  const columns: Column<KeeperAccount>[] = [
    {
      key: 'name',
      header: '계정',
      render: (r) => (
        <span className="flex flex-wrap items-center gap-2">
          {r.displayName}
          {r.isKeeper && <Badge variant="brand">카페지기</Badge>}
          {r.deleted && <Badge variant="neutral">보관</Badge>}
        </span>
      ),
    },
    {
      key: 'kind',
      header: '유형',
      render: (r) => (r.kind === 'PERSONAL' ? '개인' : '단체'),
    },
    {
      key: 'balance',
      header: '잔액',
      numeric: true,
      render: (r) => formatPoint(r.balance),
    },
    {
      key: 'actions',
      header: '작업',
      render: (r) =>
        r.deleted ? (
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              try {
                await restoreCafeAccount(r.id);
                setAccounts((prev) =>
                  prev.map((a) => (a.id === r.id ? { ...a, deleted: false } : a)),
                );
                toast.success('계정을 복원했습니다.');
              } catch (error) {
                toast.error(error instanceof Error ? error.message : '복원하지 못했습니다.');
              }
            }}
          >
            복원
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              try {
                // 지갑 잔액과 원장 기록은 남는다 — 포인트는 불변 복식 원장이 진실 원천이다.
                await archiveCafeAccount(r.id);
                setAccounts((prev) =>
                  prev.map((a) => (a.id === r.id ? { ...a, deleted: true } : a)),
                );
                toast.success('계정을 보관했습니다.');
              } catch (error) {
                toast.error(error instanceof Error ? error.message : '보관하지 못했습니다.');
              }
            }}
          >
            삭제
          </Button>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">CafeAccount</h1>
          {!isLive() && (
            <p className="mt-2 text-sm text-warning-text">
              예시 데이터입니다. 보관·복원은 서버에 연결해야 반영됩니다.
            </p>
          )}
          <p className="mt-1 text-muted-foreground">PIN·카페지기·잔액은 계정이 소유합니다</p>
        </div>
        <Button size="md" onClick={() => setCreateOpen(true)}>
          계정 등록
        </Button>
      </div>

      <DataTable
        caption="CafeAccount 목록"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        toolbar={
          <ListFilters>
            <ListFilterField label="유형">
              <Select value={kind} onValueChange={(v) => setKind(v as KindFilter)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">활성 전체</SelectItem>
                  <SelectItem value="PERSONAL">개인</SelectItem>
                  <SelectItem value="GROUP">단체</SelectItem>
                  <SelectItem value="DELETED">보관</SelectItem>
                </SelectContent>
              </Select>
            </ListFilterField>
          </ListFilters>
        }
      />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>계정 등록</DialogTitle>
            <DialogDescription>포인트 잔액 입력란은 없습니다. 충전·원장으로만 늘립니다.</DialogDescription>
          </DialogHeader>
          <CafeAccountForm
            value={form}
            onChange={setForm}
            positions={[
              { id: 'member', label: '성도' },
              { id: 'deacon', label: '집사' },
            ]}
          />
          <DialogFooter>
            <Button variant="outline" size="md" onClick={() => setCreateOpen(false)}>
              취소
            </Button>
            <Button
              size="md"
              onClick={() => {
                setAccounts((prev) => [
                  {
                    id: String(Date.now()),
                    displayName: form.name || '새 계정',
                    kind: 'PERSONAL',
                    balance: 0,
                    isKeeper: form.isBarista,
                    deleted: false,
                  },
                  ...prev,
                ]);
                setCreateOpen(false);
                toast.success('계정을 등록했습니다. (fixture)');
              }}
            >
              저장
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
