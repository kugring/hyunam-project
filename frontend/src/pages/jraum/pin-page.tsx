import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PinKeypad } from '@/components/kiosk/pin-keypad';
import { PointAccountSummary } from '@/components/kiosk/point-account-summary';
import { Button } from '@/components/ui/button';
import { FIXTURE_POINT_ACCOUNT } from '@/jraum/kiosk-fixtures';
import { useKioskSession } from '@/jraum/kiosk-session';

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
      setError('PIN이 올바르지 않습니다. 다시 입력해 주세요.');
      setPin('');
    }
  }, [pin, setAccount]);

  if (confirmed) {
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-5rem)] max-w-md flex-col justify-center gap-6 p-6">
        <PointAccountSummary name={FIXTURE_POINT_ACCOUNT.displayName} balance={FIXTURE_POINT_ACCOUNT.balance} />
        <Button size="lg" onClick={() => navigate('/jraum/menu')}>
          메뉴로
        </Button>
        <Button variant="ghost" size="md" onClick={() => navigate('/jraum/payment')}>
          결제수단 다시 선택
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-5rem)] max-w-md flex-col items-center justify-center gap-8 p-6">
      <div className="text-center">
        <h1 className="text-3xl font-semibold">포인트 PIN</h1>
        <p className="mt-2 text-lg text-muted-foreground">숫자 6자리를 입력하세요</p>
      </div>
      <PinKeypad value={pin} onChange={setPin} length={6} error={error} />
      <Button variant="ghost" size="md" onClick={() => navigate('/jraum/payment')}>
        이전
      </Button>
      <p className="text-sm text-muted-foreground">검수용 PIN: 000000</p>
    </div>
  );
}
