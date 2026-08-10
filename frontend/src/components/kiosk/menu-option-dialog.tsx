import { useEffect, useMemo, useState } from 'react';
import * as RadioGroupPrimitive from '@radix-ui/react-radio-group';
import { Check, ShoppingCart } from 'lucide-react';
import { formatWon } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { RadioGroup } from '@/components/ui/radio-group';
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

/*
 * 옵션 선택 (J-03)
 *
 * 이전에는 `<button role="radio">`를 손으로 붙였다. 스크린리더에는 "라디오 1/4"로
 * 안내되는데 방향키가 동작하지 않고 모든 항목이 탭 순서에 들어가, 안내와 실제
 * 조작이 어긋났다(4.1.2). 단일 선택은 이미 설치돼 있는 Radix RadioGroup에
 * 맡긴다 — roving tabindex·방향키·타입어헤드가 따라온다.
 *
 * 복수 선택은 라디오가 아니므로 `aria-pressed` 토글 버튼으로 둔다. 각각이 독립
 * 토글이라 방향키 그룹 이동이 필요 없고, 네이티브 탭 순서가 맞는 동작이다.
 *
 * 카드 모양은 그대로다. 시각 표현은 §5-1(선택 = 면+보더+체크, 색 단독 금지).
 */
const choiceCard = [
  'relative flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-3 py-4 text-center lg:min-h-24',
  'transition-[border-color,background-color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)]',
  'active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
].join(' ');

const choiceOn = 'border-cta bg-cta/8 text-area-jraum-text';
const choiceOff = 'border-border bg-card text-muted-foreground hover:bg-muted/50';

function ChoiceBody({ option, on }: { option: CafeOption; on: boolean }) {
  return (
    <>
      {on && (
        <span className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-cta text-cta-foreground">
          <Check className="size-3.5" aria-hidden />
        </span>
      )}
      <span className={cn('text-lg font-semibold lg:text-xl', on && 'text-area-jraum-text')}>
        {option.name}
      </span>
      {option.extraPrice ? (
        <span className="text-sm tabular-nums opacity-80">+{formatWon(option.extraPrice)}</span>
      ) : null}
    </>
  );
}

function OptionChoiceGroup({
  group,
  selected,
  onToggle,
}: {
  group: OptionGroup;
  selected: string[];
  onToggle: (optionId: string) => void;
}) {
  if (group.multiple) {
    return (
      <div role="group" aria-label={group.name} className="grid grid-cols-2 gap-3">
        {group.options.map((o) => {
          const on = selected.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(o.id)}
              className={cn(choiceCard, on ? choiceOn : choiceOff)}
            >
              <ChoiceBody option={o} on={on} />
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <RadioGroup
      aria-label={group.name}
      className="grid grid-cols-2 gap-3"
      value={selected[0] ?? ''}
      onValueChange={onToggle}
    >
      {group.options.map((o) => {
        const on = selected[0] === o.id;
        return (
          <RadioGroupPrimitive.Item
            key={o.id}
            value={o.id}
            className={cn(choiceCard, on ? choiceOn : choiceOff)}
          >
            <ChoiceBody option={o} on={on} />
          </RadioGroupPrimitive.Item>
        );
      })}
    </RadioGroup>
  );
}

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
                <OptionChoiceGroup
                  group={g}
                  selected={selected[g.id] ?? []}
                  onToggle={(optionId) => toggle(g, optionId)}
                />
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
