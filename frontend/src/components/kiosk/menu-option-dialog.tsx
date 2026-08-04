import { useEffect, useMemo, useState } from 'react';
import { ShoppingCart } from 'lucide-react';
import { formatWon } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { QuantityStepper } from '@/components/kiosk/quantity-stepper';
import type { MenuItem } from '@/components/kiosk/menu-grid';

/*
 * MenuOptionDialog — 시안 ③의 옵션·수량 선택 모달
 *
 * 데이터 규칙 (현암교회-데이터모델.md §5.3)
 *   옵션은 OptionGroup(온도·컵크기·샷조절·시럽) 아래 CafeOption으로 구성된다.
 *   `required` 그룹은 선택 전까지 담기 버튼을 막는다. 서버도 같은 검증을 하지만
 *   화면에서 먼저 막아야 실패 왕복이 생기지 않는다.
 *   삭제된 옵션은 목록에서 제외되어 내려온다.
 */

export type CafeOption = { id: string; name: string; extraPrice?: number };
export type OptionGroup = { id: string; name: string; required?: boolean; multiple?: boolean; options: CafeOption[] };

export type MenuOptionDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: MenuItem | null;
  groups: OptionGroup[];
  onAddToCart: (payload: { item: MenuItem; selected: Record<string, string[]>; quantity: number }) => void;
};

export function MenuOptionDialog({ open, onOpenChange, item, groups, onAddToCart }: MenuOptionDialogProps) {
  const [quantity, setQuantity] = useState(1);
  const [selected, setSelected] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (open) {
      setQuantity(1);
      // 필수 그룹은 첫 옵션을 기본 선택해 두어 탐색 부담을 줄인다.
      const initial: Record<string, string[]> = {};
      for (const g of groups) {
        if (g.required && g.options[0]) initial[g.id] = [g.options[0].id];
      }
      setSelected(initial);
    }
  }, [open, groups]);

  const extra = useMemo(() => {
    let sum = 0;
    for (const g of groups) {
      for (const id of selected[g.id] ?? []) {
        sum += g.options.find((o) => o.id === id)?.extraPrice ?? 0;
      }
    }
    return sum;
  }, [groups, selected]);

  const missing = groups.filter((g) => g.required && !(selected[g.id]?.length));

  function toggle(group: OptionGroup, optionId: string) {
    setSelected((prev) => {
      const current = prev[group.id] ?? [];
      if (group.multiple) {
        return {
          ...prev,
          [group.id]: current.includes(optionId) ? current.filter((id) => id !== optionId) : [...current, optionId],
        };
      }
      return { ...prev, [group.id]: [optionId] };
    });
  }

  if (!item) return null;
  const unit = item.price + extra;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{item.name}</DialogTitle>
          <p className="text-lg font-semibold text-second-foreground lg:text-xl">{formatWon(unit)}</p>
        </DialogHeader>

        <div className="flex items-center justify-between">
          <span className="text-base text-muted-foreground">수량</span>
          <QuantityStepper label={item.name} value={quantity} onChange={setQuantity} />
        </div>

        {groups.length > 0 && (
          <Tabs defaultValue={groups[0].id}>
            <TabsList className="flex-wrap">
              {groups.map((g) => (
                <TabsTrigger key={g.id} value={g.id}>
                  {g.name}
                  {g.required && <span className="ml-1 text-destructive-text">*</span>}
                </TabsTrigger>
              ))}
            </TabsList>

            {groups.map((g) => (
              <TabsContent key={g.id} value={g.id} className="pt-4">
                <div
                  role={g.multiple ? 'group' : 'radiogroup'}
                  aria-label={g.name}
                  className="grid grid-cols-2 gap-3"
                >
                  {g.options.map((o) => {
                    const on = (selected[g.id] ?? []).includes(o.id);
                    return (
                      <button
                        key={o.id}
                        type="button"
                        role={g.multiple ? 'checkbox' : 'radio'}
                        aria-checked={on}
                        onClick={() => toggle(g, o.id)}
                        className={[
                          'flex min-h-11 items-center justify-between gap-2 rounded-md border px-4 py-3 text-base transition-colors lg:min-h-14',
                          on
                            ? 'border-primary bg-secondary text-secondary-foreground font-semibold'
                            : 'border-border bg-card text-card-foreground hover:bg-muted',
                        ].join(' ')}
                      >
                        <span>{o.name}</span>
                        {o.extraPrice ? (
                          <span className="text-sm text-muted-foreground">+{formatWon(o.extraPrice)}</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </TabsContent>
            ))}
          </Tabs>
        )}

        {missing.length > 0 && (
          <p role="alert" className="text-base text-destructive-text">
            {missing.map((g) => g.name).join(', ')} 을(를) 선택해 주세요.
          </p>
        )}

        <div className="flex gap-3">
          <Button variant="outline" size="lg" onClick={() => onOpenChange(false)}>
            이전
          </Button>
          <Button
            size="lg"
            className="flex-1"
            disabled={missing.length > 0}
            onClick={() => {
              onAddToCart({ item, selected, quantity });
              onOpenChange(false);
            }}
          >
            <ShoppingCart />
            주문담기 · {formatWon(unit * quantity)}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
