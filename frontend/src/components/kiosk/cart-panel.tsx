import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { LogOut, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatPoint, formatWon } from '@/lib/format';
import { QuantityStepper } from '@/components/kiosk/quantity-stepper';
import { TemperatureBadge, type Temperature } from '@/components/kiosk/temperature-badge';
import { usePresenceList } from '@/components/kiosk/use-presence-list';

/*
 * CartPanel / CartLine — Figma 장바구니 메뉴 카드 161:18433
 * 주문 화면 232:1433 오른쪽 패널과 동일 카드.
 */

export type CartLineItem = {
  id: string;
  name: string;
  optionSummary?: string;
  temperature?: Temperature;
  unitPrice: number;
  quantity: number;
  imageUrl?: string;
  unavailable?: boolean;
};

export type CartAccount = {
  displayName: string;
  balance: number;
};

export function CartLine({
  line,
  onQuantityChange,
  onRemove,
  entering = false,
  exiting = false,
}: {
  line: CartLineItem;
  onQuantityChange: (id: string, next: number) => void;
  onRemove: (id: string) => void;
  entering?: boolean;
  exiting?: boolean;
}) {
  return (
    <li
      data-node-id="161:18433"
      className={cn(
        /* Figma: gap-20 · p-17 · rounded-12 · border · drop-shadow · items-end.
           카드 면은 card 토큰 — cta-foreground는 글자색이라 면으로 쓰지 않는다(J-06) */
        'flex items-end gap-5 rounded-xl border border-border bg-card p-[17px] shadow-xs',
        'origin-top transition-[opacity,transform] duration-[var(--duration-base)]',
        entering &&
          '[animation:cart-line-in_var(--duration-slow)_var(--ease-out)_both] motion-reduce:animate-none',
        exiting &&
          'pointer-events-none [animation:cart-line-out_var(--duration-base)_var(--ease-in)_both] motion-reduce:animate-none',
        line.unavailable && 'border-destructive-border bg-destructive-bg',
      )}
      aria-hidden={exiting || undefined}
    >
      <div className="relative size-16 shrink-0 overflow-visible rounded-xl bg-muted">
        {line.imageUrl ? (
          <img alt="" src={line.imageUrl} className="size-full rounded-xl object-cover" />
        ) : null}
        {line.temperature && (
          <TemperatureBadge
            temperature={line.temperature}
            size="sm"
            /* Figma 온도: left -7 / top -6 */
            className="absolute -top-1.5 -left-[7px]"
          />
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-col gap-1 items-start">
          <div className="flex w-full items-start justify-between gap-2">
            <span className="truncate text-lg leading-6 text-foreground">{line.name}</span>
            <button
              type="button"
              data-remove-line={line.id}
              onClick={() => onRemove(line.id)}
              disabled={exiting}
              className={cn(
                'relative shrink-0 text-foreground transition-[color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)]',
                'hover:text-second-foreground active:scale-90',
                'after:absolute after:left-1/2 after:top-1/2 after:size-11 after:-translate-x-1/2 after:-translate-y-1/2 after:content-[""]',
              )}
              aria-label={`${line.name} 장바구니에서 빼기`}
            >
              <X className="size-5" strokeWidth={2.25} />
            </button>
          </div>
          {line.optionSummary ? (
            <span className="text-xs text-second-foreground">{line.optionSummary}</span>
          ) : null}
        </div>

        {line.unavailable ? (
          <p className="mt-1 text-sm text-destructive-text">
            판매가 중지되어 주문할 수 없습니다. 빼고 진행해 주세요.
          </p>
        ) : (
          <div className="flex w-full items-end justify-between gap-2">
            <span className="text-lg leading-[26px] tabular-nums text-price">
              {formatWon(line.unitPrice * line.quantity)}
            </span>
            <QuantityStepper
              size="compact"
              label={line.name}
              value={line.quantity}
              onChange={(next) => onQuantityChange(line.id, next)}
            />
          </div>
        )}
      </div>
    </li>
  );
}

function AnimatedTally({
  value,
  className,
  children,
}: {
  value: number | string;
  className?: string;
  children: ReactNode;
}) {
  const prev = useRef(value);
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    if (prev.current === value) return;
    prev.current = value;
    setPulse(true);
    const t = window.setTimeout(() => setPulse(false), 320);
    return () => window.clearTimeout(t);
  }, [value]);

  return (
    <span
      className={cn(
        className,
        pulse && '[animation:tally-tick_var(--duration-base)_var(--ease-out)_both] motion-reduce:animate-none',
      )}
    >
      {children}
    </span>
  );
}

export function CartPanel({
  lines,
  total,
  account,
  onQuantityChange,
  onRemove,
  onCheckout,
  onCharge,
  onSwitchToCash,
  onExit,
  className,
}: {
  lines: CartLineItem[];
  total: number;
  account?: CartAccount;
  onQuantityChange: (id: string, next: number) => void;
  onRemove: (id: string) => void;
  onCheckout: () => void;
  /** 포인트 잔액 부족 시 「충전하기」 */
  onCharge?: () => void;
  /** 잔액 부족 시 장바구니를 유지한 채 현금으로 (J-05 F5 · D3) */
  onSwitchToCash?: () => void;
  onExit?: () => void;
  className?: string;
}) {
  const blocked = lines.some((l) => l.unavailable);
  const empty = lines.length === 0;
  const count = lines.reduce((sum, l) => sum + l.quantity, 0);
  const needsCharge =
    account != null && total > 0 && account.balance < total && typeof onCharge === 'function';
  const presence = usePresenceList(lines, 'base');
  const listEmpty = presence.length === 0;

  const listRef = useRef<HTMLUListElement>(null);
  const checkoutRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);

  /*
   * 행을 빼면 포커스가 사라진다 (J-03 · 2.4.3).
   * X 버튼은 삭제 순간 `disabled`가 되고, disabled 요소는 포커스를 잃어
   * 포커스가 <body>로 떨어진다. 키보드 사용자는 목록 처음부터 다시 탭한다.
   * 다음 행의 빼기 버튼으로, 마지막 행이었으면 결제 버튼으로 옮긴다.
   */
  const focusAfterRemove = useCallback((removedId: string) => {
    const root = listRef.current;
    if (!root) return;
    const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-remove-line]')];
    const idx = buttons.findIndex((b) => b.dataset.removeLine === removedId);
    const next = buttons[idx + 1] ?? buttons[idx - 1];
    if (next) {
      next.focus();
      return;
    }
    /* 마지막 한 줄을 뺐다. 목록이 사라지고 결제 버튼도 disabled가 되므로
       패널 자체로 옮긴다 — 스크린리더가 "장바구니 / 비어 있습니다"를 읽는다. */
    const checkout = checkoutRef.current;
    if (checkout && !checkout.disabled) checkout.focus();
    else panelRef.current?.focus();
  }, []);

  const handleRemove = useCallback(
    (id: string) => {
      focusAfterRemove(id);
      onRemove(id);
    },
    [focusAfterRemove, onRemove],
  );

  /* 담기·빼기·수량 변경을 한 곳에서 알린다. 상시 마운트라야 낭독된다 (4.1.3). */
  const cartNotice = empty
    ? ''
    : `장바구니 ${count}개, 합계 ${formatWon(total)}`;

  return (
    <aside
      ref={panelRef}
      tabIndex={-1}
      className={cn(
        'flex h-full flex-col border-l border-border bg-background focus:outline-none',
        className,
      )}
      aria-label="장바구니"
    >
      <header className="flex h-[72px] shrink-0 items-center justify-between gap-2 bg-cta px-5">
        <div className="flex items-center gap-2">
          <h2 className="text-[1.75rem] text-cta-foreground">장바구니</h2>
          <AnimatedTally
            value={count}
            className="inline-flex rounded-full bg-background px-3 py-0.5 text-xl tabular-nums text-area-jraum-text"
          >
            <span
              key={count}
              className={cn(
                'inline-block',
                count > 0 &&
                  '[animation:badge-pop_var(--duration-base)_var(--ease-out)_both] motion-reduce:animate-none',
              )}
            >
              {count}
            </span>
          </AnimatedTally>
        </div>
        {onExit && (
          <button
            type="button"
            onClick={onExit}
            aria-label="주문 그만두고 처음으로"
            className="flex size-12 items-center justify-center rounded-full border border-white/30 bg-white/20 text-cta-foreground transition-[background-color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)] hover:bg-white/30 active:scale-[0.96]"
          >
            <LogOut className="size-6" />
          </button>
        )}
      </header>

      {account && (
        <div className="flex shrink-0 items-start justify-between gap-4 px-6 py-3.5">
          <div className="flex flex-col">
            <span className="text-sm text-muted-foreground">안녕하세요,</span>
            <span className="text-xl text-foreground">{account.displayName} 님</span>
          </div>
          <div className="flex flex-col text-right">
            <span className="text-sm text-muted-foreground">보유 포인트</span>
            {/* 충전 반영 순간 tally-tick — 숫자만 조용히 바뀌지 않게 (J-06) */}
            <AnimatedTally value={account.balance} className="text-xl tabular-nums text-price">
              {formatPoint(account.balance)}
            </AnimatedTally>
          </div>
        </div>
      )}

      {listEmpty ? (
        <div
          role="status"
          className={cn(
            'flex flex-1 flex-col items-center justify-center gap-1 px-6 py-10 text-center',
            empty &&
              '[animation:fade-in_var(--duration-base)_var(--ease-out)_both] motion-reduce:animate-none',
          )}
        >
          {/* 빈 화면은 사실 진술이 아니라 다음 행동을 가르치는 자리다 (J-08) */}
          <p className="text-lg text-foreground">담은 메뉴가 없습니다</p>
          <p className="text-base text-muted-foreground">왼쪽에서 메뉴를 눌러 담아 주세요.</p>
        </div>
      ) : (
        <ul ref={listRef} className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4">
          {presence.map(({ item, entering, exiting }) => (
            <CartLine
              key={item.id}
              line={item}
              entering={entering}
              exiting={exiting}
              onQuantityChange={onQuantityChange}
              onRemove={handleRemove}
            />
          ))}
        </ul>
      )}

      <p aria-live="polite" className="sr-only">
        {cartNotice}
      </p>

      <div className="flex shrink-0 flex-col gap-5 px-5 py-6">
        <div className="flex items-center justify-between">
          <span className="text-lg text-foreground">합계:</span>
          <AnimatedTally value={total} className="text-xl font-semibold tabular-nums text-price">
            <strong className="font-semibold">{formatWon(total)}</strong>
          </AnimatedTally>
        </div>
        <button
          ref={checkoutRef}
          type="button"
          onClick={needsCharge ? onCharge : onCheckout}
          disabled={empty || blocked || (needsCharge && !onCharge)}
          className={cn(
            'w-full rounded-2xl bg-cta py-5 text-3xl text-cta-foreground transition-[opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)]',
            'hover:opacity-90 active:scale-[0.98]',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            'disabled:pointer-events-none disabled:opacity-40',
          )}
        >
          {needsCharge ? '충전하기' : '결제하기'}
        </button>
        {empty && (
          <p role="status" className="text-sm text-muted-foreground">
            메뉴를 담은 뒤 결제할 수 있습니다.
          </p>
        )}
        {needsCharge && (
          <>
            <p role="status" className="text-sm text-destructive-text">
              보유 포인트가 부족합니다. 충전하거나 현금으로 주문해 주세요.
            </p>
            {/* F5 — 담은 메뉴를 유지한 채 현금으로 넘어간다 */}
            {onSwitchToCash && (
              <button
                type="button"
                onClick={onSwitchToCash}
                className={cn(
                  'w-full rounded-2xl border-2 border-border py-3 text-xl text-foreground',
                  'transition-[background-color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)]',
                  'hover:bg-muted active:scale-[0.98]',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                )}
              >
                현금으로 결제하기
              </button>
            )}
          </>
        )}
        {blocked && (
          <p className="text-sm text-destructive-text">판매 중지된 항목을 빼야 결제할 수 있습니다.</p>
        )}
      </div>
    </aside>
  );
}
