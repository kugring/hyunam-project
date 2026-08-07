import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { PinKeypad } from '@/components/kiosk/pin-keypad';
import { Button } from '@/components/ui/button';
import { FIXTURE_POINT_ACCOUNT } from '@/features/jraum/kiosk-fixtures';
import { useKioskSession } from '@/features/jraum/kiosk-session';

/** fixture PIN — 실인증은 P7. */
const FIXTURE_PIN = '000000';

export type PinDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** PIN 검증·계정 세팅 후 호출 (보통 `/jraum/menu` 이동). */
  onSuccess: () => void;
};

/**
 * PinDialog — 시작 화면 위 포인트 PIN 모달
 *
 * MenuOptionDialog와 동일 Dialog fade/scale · font-kiosk.
 * 성공 시 중간 계정 확인 없이 onSuccess → 메뉴.
 */
export function PinDialog({ open, onOpenChange, onSuccess }: PinDialogProps) {
  const { setAccount } = useKioskSession();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | undefined>();
  const doneRef = useRef(false);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  useEffect(() => {
    if (!open) {
      doneRef.current = false;
      return;
    }
    setPin('');
    setError(undefined);
  }, [open]);

  useEffect(() => {
    if (!open || pin.length < 6 || doneRef.current) return;
    if (pin === FIXTURE_PIN) {
      doneRef.current = true;
      setError(undefined);
      flushSync(() => {
        setAccount({
          id: FIXTURE_POINT_ACCOUNT.id,
          name: FIXTURE_POINT_ACCOUNT.displayName,
          balance: FIXTURE_POINT_ACCOUNT.balance,
        });
      });
      onOpenChange(false);
      onSuccessRef.current();
    } else {
      setError('PIN을 확인해 주세요');
      setPin('');
    }
  }, [pin, open, setAccount, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showClose={false}
        overlayClassName="bg-foreground/55"
        className="font-kiosk max-h-[min(92dvh,820px)] w-[min(94vw,760px)] max-w-none gap-0 overflow-y-auto rounded-[1.75rem] border-0 bg-card p-7 text-foreground shadow-lg sm:p-8 lg:p-10"
      >
        <div className="grid items-center gap-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-14">
          <div className="flex flex-col gap-4 lg:gap-5">
            <p className="text-lg font-medium text-price">포인트 결제</p>
            <DialogTitle className="text-3xl leading-snug tracking-tight lg:text-[2.5rem]">
              PIN 6자리를 입력해 주세요
            </DialogTitle>
            <DialogDescription className="text-lg leading-relaxed text-second-foreground lg:text-xl">
              계정 검색 없이 PIN만으로 인증합니다
            </DialogDescription>
            <Button
              variant="ghost"
              size="lg"
              className="mt-1 w-fit px-0 text-foreground"
              onClick={() => onOpenChange(false)}
            >
              이전으로
            </Button>
            <p className="font-sans text-sm text-second-foreground">검수용 PIN: 000000</p>
          </div>

          <div className="flex justify-center lg:justify-end lg:pl-2">
            <PinKeypad
              value={pin}
              onChange={(next) => {
                setError(undefined);
                setPin(next);
              }}
              onReset={() => setError(undefined)}
              length={6}
              error={error}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
