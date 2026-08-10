import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

/*
 * 유휴 경고 (J-05 F1 · D4)
 *
 * 2.2.1은 시간 제한을 **만료 전에** 알리고 연장 수단을 줄 것을 요구한다.
 * 남은 초는 sr-only live로 따로 읽는다 — 큰 숫자에 aria-live를 걸면
 * 카운트다운이 매초 낭독된다(J-03에서 고친 것과 같은 실수).
 */
export function IdleWarningDialog({
  open,
  secondsLeft,
  onStay,
  onLeave,
}: {
  open: boolean;
  secondsLeft: number;
  onStay: () => void;
  onLeave: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onStay()}>
      <DialogContent
        showClose={false}
        overlayClassName="bg-foreground/55"
        className="font-kiosk w-[min(92vw,520px)] max-w-none gap-0 rounded-[1.75rem] border-0 bg-card p-7 text-foreground shadow-lg sm:p-9"
      >
        <div className="flex flex-col items-center gap-5 text-center">
          <DialogTitle className="text-3xl font-semibold tracking-tight">
            주문을 계속하시겠어요?
          </DialogTitle>
          <DialogDescription className="text-lg text-second-foreground">
            잠시 조작이 없어 곧 처음 화면으로 돌아갑니다.
          </DialogDescription>

          <p
            className="text-6xl font-semibold tabular-nums text-area-jraum-text"
            aria-hidden="true"
          >
            {secondsLeft}
          </p>
          <p aria-live="polite" className="sr-only">
            {secondsLeft <= 5 ? `${secondsLeft}초 뒤 처음 화면으로 돌아갑니다.` : ''}
          </p>

          <div className="flex w-full flex-col gap-2 pt-1">
            <Button variant="cta" size="lg" onClick={onStay}>
              계속하기
            </Button>
            <Button variant="outline" size="lg" onClick={onLeave}>
              처음으로
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
