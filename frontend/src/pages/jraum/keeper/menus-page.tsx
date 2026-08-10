import { useState } from 'react';
import { MenuAvailabilityAction } from '@/components/cafe/menu-availability-action';
import { DataTable, type Column } from '@/components/ui/data-table';
import { formatWon } from '@/lib/format';
import { toast } from 'sonner';
import { archiveMenu, isLive, restoreMenu } from '@/lib/api/resources/keeper';
import { KEEPER_MENUS, type KeeperMenu } from '@/features/jraum/keeper-catalog-fixtures';

export function KeeperMenusPage() {
  const [menus, setMenus] = useState<KeeperMenu[]>(KEEPER_MENUS);

  const columns: Column<KeeperMenu>[] = [
    { key: 'name', header: '메뉴', render: (r) => r.name },
    { key: 'category', header: '분류', render: (r) => r.category },
    {
      key: 'price',
      header: '가격',
      numeric: true,
      render: (r) => formatWon(r.price),
    },
    {
      key: 'availability',
      header: '판매',
      render: (r) => (
        <MenuAvailabilityAction
          menuName={r.name}
          stopped={r.stopped}
          onStop={async () => {
            // 소프트 삭제라 지난 주문의 메뉴 스냅샷은 그대로 남는다.
            await archiveMenu(r.id);
            setMenus((prev) => prev.map((m) => (m.id === r.id ? { ...m, stopped: true } : m)));
            toast.success('판매를 중지했습니다.');
          }}
          onResume={async () => {
            await restoreMenu(r.id);
            setMenus((prev) => prev.map((m) => (m.id === r.id ? { ...m, stopped: false } : m)));
            toast.success('다시 판매합니다.');
          }}
        />
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold">메뉴</h1>
        <p className="mt-1 text-muted-foreground">
          활성 플래그 없이 deleted_at으로 판매 중지를 판단합니다
        </p>
        {!isLive() && (
          <p className="mt-2 text-sm text-warning-text">
            예시 데이터입니다. 판매 중지는 서버에 연결해야 반영됩니다.
          </p>
        )}
      </div>
      <DataTable caption="메뉴 목록" columns={columns} rows={menus} rowKey={(r) => r.id} />
    </div>
  );
}
