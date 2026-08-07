import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PinKeypad } from '@/components/kiosk/pin-keypad';
import { PointAccountSummary } from '@/components/kiosk/point-account-summary';
import { Button } from '@/components/ui/button';
import { FIXTURE_POINT_ACCOUNT } from '@/features/jraum/kiosk-fixtures';
import { useKioskSession } from '@/features/jraum/kiosk-session';

/** fixture PIN — 실인증은 P7. */
const FIXTURE_PIN = '000000';

export function JraumPinPage() {
  const navigate = useNavigate();
  const { paymentMethod, setAccount } = useKioskSession();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (paymentMethod !== 'point') navigate('/jraum/payment', { replace: true });
  }, [paymentMethod, navigate]);

  useEffect(() => {
    if (pin.length < 6) return;
    if (pin === FIXTURE_PIN) {
      setError(undefined);
      setAccount({
        id: FIXTURE_POINT_ACCOUNT.id,
        name: FIXTURE_POINT_ACCOUNT.displayName,
        balance: FIXTURE_POINT_ACCOUNT.balance,
      });
      setConfirmed(true);
    } else {
      setError('PIN을 확인해 주세요');
      setPin('');
    }
  }, [pin, setAccount]);

  if (confirmed) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 p-6 lg:p-10">
        <div className="rounded-3xl bg-muted/50 p-8 shadow-xs">
          <p className="text-center text-md font-medium text-area-jraum lg:text-lg">포인트 계정 확인</p>
          <div className="mt-6">
            <PointAccountSummary name={FIXTURE_POINT_ACCOUNT.displayName} balance={FIXTURE_POINT_ACCOUNT.balance} />
          </div>
          <div className="mt-8 flex flex-col gap-3">
            <Button variant="cta" size="lg" onClick={() => navigate('/jraum/menu')}>
              메뉴로
            </Button>
            <Button variant="ghost" size="lg" onClick={() => navigate('/jraum/payment')}>
              결제수단 다시 선택
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-8 p-6 lg:p-10">
      <div className="w-full rounded-3xl bg-muted/40 px-6 py-10 shadow-xs lg:px-8">
        <div className="text-center">
          <p className="text-md font-medium text-area-jraum lg:text-lg">포인트 결제</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight lg:text-4xl">PIN을 입력해 주세요</h1>
          <span className="mx-auto mt-4 block h-1.5 w-16 rounded-full bg-cta" aria-hidden />
          <p className="mt-3 text-lg text-muted-foreground lg:text-xl">숫자 6자리를 입력하세요</p>
        </div>
        <div className="mt-8 flex justify-center">
          <PinKeypad value={pin} onChange={setPin} length={6} error={error} />
        </div>
        <div className="mt-8 flex flex-col items-center gap-2">
          <Button variant="ghost" size="lg" onClick={() => navigate('/jraum/payment')}>
            이전
          </Button>
          <p className="font-sans text-sm text-muted-foreground">검수용 PIN: 000000</p>
        </div>
      </div>
    </div>
  );
}
