import { useNavigate } from 'react-router-dom';
import { PaymentMethodCard } from '@/components/kiosk/payment-method-card';
import { Button } from '@/components/ui/button';
import { useKioskSession } from '@/jraum/kiosk-session';

export function JraumPaymentPage() {
  const navigate = useNavigate();
  const { setPaymentMethod, setAccount } = useKioskSession();

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-5rem)] max-w-4xl flex-col justify-center gap-8 p-6">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-3xl font-semibold">결제 수단</h1>
        <p className="text-lg text-muted-foreground">포인트 또는 현금을 먼저 선택합니다</p>
      </div>
      <PaymentMethodCard
        onSelect={(method) => {
          setPaymentMethod(method);
          setAccount(null);
          navigate(method === 'point' ? '/jraum/pin' : '/jraum/menu');
        }}
      />
      <div className="flex justify-center">
        <Button variant="ghost" size="md" onClick={() => navigate('/jraum/start')}>
          처음으로
        </Button>
      </div>
    </div>
  );
}
