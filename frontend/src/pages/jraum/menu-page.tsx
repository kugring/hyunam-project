import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { OrderScreen } from '@/components/kiosk/order-screen';
import { KIOSK_CATEGORIES, KIOSK_MENUS } from '@/features/jraum/kiosk-fixtures';
import { useKioskSession } from '@/features/jraum/kiosk-session';

export function JraumMenuPage() {
  const navigate = useNavigate();
  const { paymentMethod, account, lines, setLines } = useKioskSession();
  const [activeCategoryId, setActiveCategoryId] = useState(KIOSK_CATEGORIES[0]?.id ?? '');

  useEffect(() => {
    if (!paymentMethod) navigate('/jraum/payment', { replace: true });
    if (paymentMethod === 'point' && !account) navigate('/jraum/pin', { replace: true });
  }, [paymentMethod, account, navigate]);

  const total = useMemo(
    () => lines.filter((l) => !l.unavailable).reduce((s, l) => s + l.unitPrice * l.quantity, 0),
    [lines],
  );

  return (
    <div className="h-dvh">
      <OrderScreen
        categories={KIOSK_CATEGORIES}
        activeCategoryId={activeCategoryId}
        onCategoryChange={setActiveCategoryId}
        items={KIOSK_MENUS[activeCategoryId] ?? []}
        onSelectItem={(item) =>
          setLines((prev) => {
            const existing = prev.find((l) => l.name === item.name && !l.unavailable);
            if (existing) {
              return prev.map((l) =>
                l.id === existing.id ? { ...l, quantity: l.quantity + 1 } : l,
              );
            }
            return [
              ...prev,
              {
                id: `${item.id}-${Date.now()}`,
                name: item.name,
                optionSummary: '기본 사이즈',
                temperature: item.temperature,
                unitPrice: item.price,
                quantity: 1,
                imageUrl: item.imageUrl,
              },
            ];
          })
        }
        cartLines={lines}
        total={total}
        account={
          account
            ? { displayName: account.name, balance: account.balance }
            : undefined
        }
        onQuantityChange={(id, next) =>
          setLines((p) => p.map((l) => (l.id === id ? { ...l, quantity: next } : l)))
        }
        onRemove={(id) => setLines((p) => p.filter((l) => l.id !== id))}
        onCheckout={() => navigate('/jraum/review')}
        onExit={() => navigate('/jraum/start')}
      />
    </div>
  );
}
