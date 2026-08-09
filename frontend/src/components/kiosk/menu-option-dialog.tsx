import { useEffect, useMemo, useState } from 'react';
import { Check, ShoppingCart } from 'lucide-react';
import { formatWon } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { QuantityStepper } from '@/components/kiosk/quantity-stepper';
import { TemperatureBadge } from '@/components/kiosk/temperature-badge';
import type { MenuItem } from '@/components/kiosk/menu-grid';
import { cn } from '@/lib/utils';

/*
 * MenuOptionDialog — 메뉴 클릭 후 옵션·수량 선택 모달
 *
 * 데이터 규칙 (현암교회-데이터모델.md §5.3)
 *   옵션은 OptionGroup(온도·컵크기·샷조절·시럽) 아래 CafeOption으로 구성된다.
 *   `required` 그룹은 선택 전까지 담기 버튼을 막는다.
 *   P6 fixture mock — 실 API는 P7.
 */

export type CafeOption = { id: string; name: string; extraPrice?: number };
export type OptionGroup = {
  id: string;
  name: string;
  required?: boolean;
  multiple?: boolean;
  options: CafeOption[];
};

export type MenuOptionDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: MenuItem | null;
  groups: OptionGroup[];
  onAddToCart: (payload: {
    item: MenuItem;
    selected: Record<string, string[]>;
    quantity: number;
    unitPrice: number;
    optionSummary: string;
  }) => void;
};

export function MenuOptionDialog({
  open,
  onOpenChange,
  item,
  groups,
  onAddToCart,
}: MenuOptionDialogProps) {
  const [quantity, setQuantity] = useState(1);
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [tab, setTab] = useState(groups[0]?.id ?? '');

  useEffect(() => {
    if (!open) return;
    setQuantity(1);
    const initial: Record<string, string[]> = {};
    for (const g of groups) {
      if (g.required && g.options[0]) initial[g.id] = [g.options[0].id];
    }
    setSelected(initial);
    setTab(groups[0]?.id ?? '');
  }, [open, groups, item?.id]);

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
          [group.id]: current.includes(optionId)
            ? current.filter((id) => id !== optionId)
            : [...current, optionId],
        };
      }
      return { ...prev, [group.id]: [optionId] };
    });
  }

  function optionSummary(): string {
    return groups
      .map((g) => {
        const names = (selected[g.id] ?? [])
          .map((id) => g.options.find((o) => o.id === id)?.name)
          .filter(Boolean);
        return names.join(', ');
      })
      .filter(Boolean)
      .join(' · ');
  }

  if (!item) return null;
  const unit = item.price + extra;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showClose={false}
        overlayClassName="bg-foreground/55"
        className="font-kiosk max-h-[min(92dvh,820px)] w-[min(92vw,720px)] max-w-none gap-0 overflow-y-auto rounded-[1.75rem] border-0 bg-card p-6 shadow-lg lg:p-8"
      >
        <div className="grid gap-5 sm:grid-cols-[11rem_1fr] sm:items-start lg:grid-cols-[13rem_1fr] lg:gap-7">
          <div className="relative aspect-square overflow-hidden rounded-2xl bg-muted">
            {item.imageUrl ? (
              <img alt="" src={item.imageUrl} className="size-full object-cover" />
            ) : null}
            {item.temperature ? (
              <TemperatureBadge temperature={item.temperature} className="absolute top-3 left-3" />
            ) : null}
          </div>

          <div className="flex flex-col gap-3">
            <DialogTitle className="text-2xl font-semibold tracking-tight lg:text-3xl">
              {item.name}
            </DialogTitle>
            <p className="text-2xl font-semibold tabular-nums text-price lg:text-3xl">{formatWon(unit)}</p>
            <QuantityStepper
              label={item.name}
              value={quantity}
              onChange={setQuantity}
              size="comfy"
              className="w-fit border-border bg-muted/80"
            />
          </div>
        </div>

        {groups.length > 0 && (
          <Tabs value={tab} onValueChange={setTab} className="mt-6">
            <TabsList className="h-auto w-full justify-start gap-0 rounded-none bg-transparent p-0">
              {groups.map((g) => (
                <TabsTrigger
                  key={g.id}
                  value={g.id}
                  className={cn(
                    'h-11 rounded-none border-b-2 border-transparent bg-transparent px-3 text-base font-medium text-muted-foreground shadow-none lg:h-12 lg:px-4 lg:text-lg',
                    'data-[state=active]:border-cta data-[state=active]:bg-transparent data-[state=active]:font-semibold data-[state=active]:text-area-jraum-text data-[state=active]:shadow-none',
                  )}
                >
                  {g.name}
                </TabsTrigger>
              ))}
            </TabsList>

            {groups.map((g) => (
              <TabsContent key={g.id} value={g.id} className="mt-4">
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
                        className={cn(
                          'relative flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-3 py-4 text-center transition-[border-color,background-color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)] lg:min-h-24',
                          'active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                          on
                            ? 'border-cta bg-cta/8 text-area-jraum-text'
                            : 'border-border bg-card text-muted-foreground hover:bg-muted/50',
                        )}
                      >
                        {on && (
                          <span className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-cta text-cta-foreground">
                            <Check className="size-3.5" aria-hidden />
                          </span>
                        )}
                        <span className={cn('text-lg font-semibold lg:text-xl', on && 'text-area-jraum-text')}>
                          {o.name}
                        </span>
                        {o.extraPrice ? (
                          <span className="text-sm tabular-nums opacity-80">+{formatWon(o.extraPrice)}</span>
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
          <p role="alert" className="mt-4 text-base text-destructive-text">
            {missing.map((g) => g.name).join(', ')}을(를) 선택해 주세요.
          </p>
        )}

        <div className="mt-6 flex gap-3">
          <DialogClose asChild>
            <Button variant="outline" size="lg" className="min-w-24 px-6">
              이전
            </Button>
          </DialogClose>
          <Button
            variant="cta"
            size="lg"
            className="min-h-14 flex-1 gap-2 text-xl active:scale-[0.98]"
            disabled={missing.length > 0}
            onClick={() => {
              onAddToCart({
                item,
                selected,
                quantity,
                unitPrice: unit,
                optionSummary: optionSummary() || '기본',
              });
              onOpenChange(false);
            }}
          >
            <ShoppingCart className="size-5" aria-hidden />
            주문담기
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
