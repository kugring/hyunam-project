import { LogOut, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatPoint, formatWon } from '@/lib/format';
import { QuantityStepper } from '@/components/kiosk/quantity-stepper';
import { TemperatureBadge, type Temperature } from '@/components/kiosk/temperature-badge';

/*
 * CartPanel / CartLine — Figma 주문 화면 232:1433의 오른쪽 "장바구니"
 *
 * 재검증 규칙 (현암교회-컴포넌트.md §2)
 *   품절·판매 중지된 항목은 API 목록에서 빠지지만, 담아 둔 사이에 바뀔 수 있다.
 *   라인마다 `unavailable`을 받아 "판매 중지됨"을 문구로 표시하고 결제를 막는다.
 *   색만으로 알리지 않는다.
 *
 * 계정 영역은 포인트 경로에서만 나온다. 현금은 계정·PIN 없이 진행하므로
 * `account`를 넘기지 않으면 그 줄이 통째로 사라진다 (화면조립계획.md §5).
 */

export type CartLineItem = {
  id: string;
  name: string;
  /** 옵션 요약. 예: "기본 사이즈 · 샷 추가" */
  optionSummary?: string;
  temperature?: Temperature;
  unitPrice: number;
  quantity: number;
  imageUrl?: string;
  /** 재검증에서 판매 중지로 확인된 항목 */
  unavailable?: boolean;
};

export type CartAccount = {
  /** 표시 이름. 개인은 성도 이름, 단체는 계정명 */
  displayName: string;
  balance: number;
};

export function CartLine({
  line,
  onQuantityChange,
  onRemove,
}: {
  line: CartLineItem;
  onQuantityChange: (id: string, next: number) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <li
      className={cn(
        'flex gap-4 rounded-xl border bg-card p-4 shadow-xs',
        line.unavailable ? 'border-destructive-border bg-destructive-bg' : 'border-border',
      )}
    >
      <div className="relative size-16 shrink-0 rounded-xl bg-muted">
        {line.imageUrl && <img src={line.imageUrl} alt="" className="size-full rounded-xl object-cover" />}
        {line.temperature && (
          <TemperatureBadge temperature={line.temperature} size="sm" className="absolute -top-1.5 -left-1.5" />
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <span className="truncate text-lg text-foreground">{line.name}</span>
          <button
            type="button"
            onClick={() => onRemove(line.id)}
            className={cn(
              'relative shrink-0 rounded-sm text-muted-foreground transition-colors hover:text-foreground',
              'after:absolute after:left-1/2 after:top-1/2 after:size-11 after:-translate-x-1/2 after:-translate-y-1/2 after:content-[""]',
            )}
            aria-label={`${line.name} 장바구니에서 빼기`}
          >
            <X className="size-5" />
          </button>
        </div>

        {line.optionSummary && <span className="text-xs text-second-foreground">{line.optionSummary}</span>}

        {line.unavailable ? (
          <p className="text-sm text-destructive-text">판매가 중지되어 주문할 수 없습니다. 빼고 진행해 주세요.</p>
        ) : (
          <div className="flex items-end justify-between gap-2">
            <span className="text-md text-primary">{formatWon(line.unitPrice * line.quantity)}</span>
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

export function CartPanel({
  lines,
  total,
  account,
  onQuantityChange,
  onRemove,
  onCheckout,
  onExit,
  className,
}: {
  lines: CartLineItem[];
  total: number;
  /** 포인트 경로에서만 넘긴다. 현금은 계정이 없다. */
  account?: CartAccount;
  onQuantityChange: (id: string, next: number) => void;
  onRemove: (id: string) => void;
  onCheckout: () => void;
  onExit?: () => void;
  className?: string;
}) {
  const blocked = lines.some((l) => l.unavailable);
  const empty = lines.length === 0;
  const count = lines.reduce((sum, l) => sum + l.quantity, 0);

  return (
    <aside className={cn('flex h-full flex-col border-l border-border bg-sidebar', className)} aria-label="장바구니">
      <header className="flex h-18 shrink-0 items-center justify-between gap-2 bg-primary px-5">
        <div className="flex items-center gap-2">
          <h2 className="text-2xl text-primary-foreground">장바구니</h2>
          <span className="rounded-full bg-background px-3 py-0.5 text-lg text-primary tabular-nums">{count}</span>
        </div>
        {onExit && (
          <button
            type="button"
            onClick={onExit}
            aria-label="주문 그만두고 처음으로"
            className="flex size-12 items-center justify-center rounded-full border border-white/30 bg-white/20 text-primary-foreground backdrop-blur-sm transition-colors hover:bg-white/30"
          >
            <LogOut className="size-6" />
          </button>
        )}
      </header>

      {account && (
        <div className="flex shrink-0 items-start justify-between gap-4 px-6 py-3.5">
          <div className="flex flex-col">
            <span className="text-sm text-muted-foreground">안녕하세요,</span>
            <span className="text-xl text-primary">{account.displayName} 님</span>
          </div>
          <div className="flex flex-col">
            <span className="text-sm text-muted-foreground">보유 포인트</span>
            <span className="text-xl text-primary tabular-nums">{formatPoint(account.balance)}</span>
          </div>
        </div>
      )}

      {empty ? (
        <p className="flex flex-1 items-center justify-center p-6 text-center text-md text-muted-foreground">
          메뉴를 선택하면 여기에 담깁니다.
        </p>
      ) : (
        <ul className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4">
          {lines.map((line) => (
            <CartLine key={line.id} line={line} onQuantityChange={onQuantityChange} onRemove={onRemove} />
          ))}
        </ul>
      )}

      <div className="flex shrink-0 flex-col gap-5 px-5 py-6">
        <div className="flex items-center justify-between">
          <span className="text-lg text-card-foreground">합계:</span>
          <strong className="text-xl text-foreground tabular-nums">{formatWon(total)}</strong>
        </div>
        <button
          type="button"
          onClick={onCheckout}
          disabled={empty || blocked}
          className={cn(
            'w-full rounded-2xl bg-cta py-5 text-3xl text-cta-foreground shadow-xs transition-[opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)]',
            'hover:opacity-90 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-40',
          )}
        >
          결제하기
        </button>
        {blocked && <p className="text-sm text-destructive-text">판매 중지된 항목을 빼야 결제할 수 있습니다.</p>}
      </div>
    </aside>
  );
}
