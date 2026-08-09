import { useState } from 'react';
import { MenuAvailabilityAction } from '@/components/cafe/menu-availability-action';
import { DataTable, type Column } from '@/components/ui/data-table';
import { formatWon } from '@/lib/format';
import { toast } from 'sonner';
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
            setMenus((prev) => prev.map((m) => (m.id === r.id ? { ...m, stopped: true } : m)));
            toast.message('판매를 중지했습니다 — 예시 화면이라 서버에 저장되지 않습니다.');
          }}
          onResume={async () => {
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
      </div>
      <DataTable caption="메뉴 목록" columns={columns} rows={menus} rowKey={(r) => r.id} />
    </div>
  );
}
