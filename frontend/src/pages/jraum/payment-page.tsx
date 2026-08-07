import { useNavigate } from 'react-router-dom';
import { PaymentMethodCard } from '@/components/kiosk/payment-method-card';
import { Button } from '@/components/ui/button';
import { useKioskSession } from '@/features/jraum/kiosk-session';

export function JraumPaymentPage() {
  const navigate = useNavigate();
  const { setPaymentMethod, setAccount } = useKioskSession();

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col justify-center gap-12 p-6 lg:p-10">
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="text-md font-medium tracking-wide text-area-jraum lg:text-lg">현암교회 · 제이라움</p>
        <h1 className="text-3xl font-semibold tracking-tight lg:text-5xl">어떻게 결제하시겠어요?</h1>
        <span className="h-1.5 w-20 rounded-full bg-cta" aria-hidden />
        <p className="text-lg text-muted-foreground lg:text-xl">포인트 또는 현금을 먼저 골라 주세요</p>
      </div>
      <PaymentMethodCard
        onSelect={(method) => {
          setPaymentMethod(method);
          setAccount(null);
          navigate(method === 'point' ? '/jraum/pin' : '/jraum/menu');
        }}
      />
      <div className="flex justify-center">
        <Button variant="ghost" size="lg" onClick={() => navigate('/jraum/start')}>
          처음으로
        </Button>
      </div>
    </div>
  );
}
