import { useEffect, useMemo, useState } from 'react';
import { Delete, X } from 'lucide-react';
import { CashRequestCountdown } from '@/components/kiosk/cash-request-countdown';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useKioskSession } from '@/features/jraum/kiosk-session';
import { isFixtureMode } from '@/lib/api/config';
import { formatWon } from '@/lib/format';
import { cn } from '@/lib/utils';

/*
 * ChargeDialog — 포인트 충전 시안 모달 (주문 화면 위)
 *
 * 시안: 두꺼운 주황 보더 · 금액칸 · 잔액/결제금액 · 퀵가산 · 3×4 키패드 · 「충전하기」
 * 흐름 §7 · fixture. API는 P7.
 */

const PRESETS = [
  { label: '+ 1천원', add: 1_000 },
  { label: '+ 5천원', add: 5_000 },
  { label: '+ 1만원', add: 10_000 },
  { label: '+ 5만원', add: 50_000 },
] as const;

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'del'] as const;

const MIN = 1_000;
const MAX = 1_000_000;
const STEP = 100;

type Phase = 'select' | 'waiting';

export type ChargeDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 장바구니 결제금액(시안 「결제금액」). */
  paymentTotal: number;
  /** 충전이 반영된 뒤 — 잔액 부족으로 왔으므로 결제 확인으로 되돌린다 (J-05 F4). */
  onCharged?: () => void;
};

function digitsToAmount(digits: string): number {
  if (!digits) return 0;
  const n = Number(digits);
  return Number.isFinite(n) ? n : 0;
}

function clampDigits(digits: string): string {
  const n = digitsToAmount(digits);
  if (n > MAX) return String(MAX);
  return digits.replace(/^0+(?=\d)/, '') || (digits.startsWith('0') ? '0' : digits);
}

export function ChargeDialog({
  open,
  onOpenChange,
  paymentTotal,
  onCharged,
}: ChargeDialogProps) {
  const { account, setAccount } = useKioskSession();
  const [phase, setPhase] = useState<Phase>('select');
  const [digits, setDigits] = useState('');
  const [requestId, setRequestId] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPhase('select');
    setDigits('');
    setRequestId(null);
    setExpired(false);
  }, [open]);

  const amount = digitsToAmount(digits);
  const valid =
    Number.isFinite(amount) && amount >= MIN && amount <= MAX && amount % STEP === 0;

  const expiresAt = useMemo(() => {
    if (phase !== 'waiting') return '';
    const t = new Date();
    t.setMinutes(t.getMinutes() + 5);
    return t.toISOString();
  }, [phase]);

  if (!account) return null;

  function appendKey(key: (typeof KEYS)[number]) {
    if (key === 'del') {
      setDigits((d) => d.slice(0, -1));
      return;
    }
    setDigits((d) => {
      const next = clampDigits(d + key);
      return next;
    });
  }

  function addPreset(add: number) {
    setDigits((d) => {
      const next = Math.min(MAX, digitsToAmount(d) + add);
      return next > 0 ? String(next) : '';
    });
  }

  function submitRequest() {
    if (!valid) return;
    setRequestId(String(Date.now()));
    setExpired(false);
    setPhase('waiting');
  }

  function completeFixture() {
    if (!account || !valid) return;
    setAccount({ ...account, balance: account.balance + amount });
    onOpenChange(false);
    onCharged?.();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showClose={false}
        overlayClassName="bg-foreground/55"
        className={cn(
          'font-kiosk max-h-[min(94dvh,820px)] w-[min(92vw,420px)] max-w-none gap-0 overflow-y-auto',
          'rounded-[1.75rem] border-[5px] border-cta bg-card p-5 text-foreground shadow-lg sm:p-6',
        )}
      >
        <div className="relative mb-4 flex items-center justify-center">
          <DialogTitle className="text-center text-2xl font-semibold tracking-tight text-foreground lg:text-3xl">
            포인트 충전
          </DialogTitle>
          <DialogDescription className="sr-only">
            충전 금액을 입력한 뒤 카운터에서 수납을 완료합니다
          </DialogDescription>
          <button
            type="button"
            aria-label="닫기"
            onClick={() => onOpenChange(false)}
            className={cn(
              'absolute top-0 right-0 flex size-10 items-center justify-center rounded-xl',
              'bg-destructive text-destructive-foreground',
              'transition-transform duration-[var(--duration-fast)] ease-[var(--ease-out)]',
              'active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            )}
          >
            <X className="size-5" strokeWidth={2.5} />
          </button>
        </div>

        {phase === 'select' ? (
          <div className="flex flex-col gap-3.5">
            <div
              className={cn(
                'flex min-h-14 items-center justify-center rounded-2xl border-[3px] border-cta bg-card px-4 py-3',
                'text-center text-lg tabular-nums text-foreground lg:text-xl',
              )}
              aria-live="polite"
            >
              {digits ? (
                <span className="font-semibold">{formatWon(amount)}</span>
              ) : (
                <span className="text-base text-muted-foreground lg:text-lg">
                  원하시는 충전 금액을 적어주세요
                </span>
              )}
            </div>

            <p className="text-center text-sm text-price lg:text-base">
              잔액: {formatWon(account.balance)} / 결제금액: {formatWon(paymentTotal)}
            </p>

            <div className="grid grid-cols-4 gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => addPreset(p.add)}
                  className={cn(
                    'rounded-xl bg-cta px-1 py-2.5 text-sm font-medium text-cta-foreground lg:text-base',
                    'transition-transform duration-[var(--duration-fast)] ease-[var(--ease-out)]',
                    'active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-label={key === 'del' ? '한 자리 지우기' : `숫자 ${key}`}
                  onClick={() => appendKey(key)}
                  className={cn(
                    'flex h-14 items-center justify-center rounded-2xl bg-cta text-2xl font-medium text-cta-foreground lg:h-16 lg:text-3xl',
                    'transition-transform duration-[var(--duration-fast)] ease-[var(--ease-out)]',
                    'active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  )}
                >
                  {key === 'del' ? <Delete className="size-7 lg:size-8" /> : key}
                </button>
              ))}
            </div>

            {!valid && digits !== '' && (
              <p role="alert" className="text-center text-sm text-destructive-text">
                1,000원 이상 1,000,000원 이하, 100원 단위로 입력해 주세요.
              </p>
            )}

            <button
              type="button"
              disabled={!valid}
              onClick={submitRequest}
              className={cn(
                'mt-1 flex h-14 w-full items-center justify-center rounded-2xl',
                'bg-muted text-xl font-semibold text-foreground',
                'transition-[opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)]',
                'active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              )}
            >
              충전하기
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {expiresAt && (
              <CashRequestCountdown
                expiresAt={expiresAt}
                announce
                onExpire={() => setExpired(true)}
              />
            )}
            <div className="flex flex-col items-center gap-1 rounded-[1.5rem] bg-area-jraum px-5 py-7 text-center text-primary-foreground">
              <p className="text-base text-primary-foreground/80">충전 요청 금액</p>
              <p className="text-4xl font-semibold tracking-tight tabular-nums lg:text-5xl">
                {formatWon(amount)}
              </p>
            </div>
            {expired ? (
              <p role="alert" className="text-center text-base text-destructive-text">
                5분이 지나 요청이 만료되었습니다. 금액을 다시 선택해 주세요.
              </p>
            ) : (
              <p className="text-center text-base text-muted-foreground">
                카페지기가 수납을 확인하면 포인트가 충전됩니다
              </p>
            )}
            <p className="text-center font-sans text-sm text-muted-foreground">요청 번호 {requestId}</p>
            <div className="flex flex-col gap-2">
              {/* 실연동에서는 카페지기 승인이 소켓으로 온다 (J-03) */}
              {!expired && isFixtureMode() && (
                <button
                  type="button"
                  onClick={completeFixture}
                  className={cn(
                    'flex h-14 w-full items-center justify-center rounded-2xl',
                    'bg-muted text-xl font-semibold text-foreground',
                    'active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  )}
                >
                  충전 완료(검수)
                </button>
              )}
              <button
                type="button"
                onClick={() => setPhase('select')}
                className={cn(
                  'flex h-12 w-full items-center justify-center rounded-2xl border-2 border-border',
                  'bg-card text-lg font-medium text-foreground',
                  'active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                )}
              >
                금액 다시 선택
              </button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
