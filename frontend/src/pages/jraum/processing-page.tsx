import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { useKioskSession } from '@/jraum/kiosk-session';

export function JraumProcessingPage() {
  const navigate = useNavigate();
  const { paymentMethod, orderNumber } = useKioskSession();

  useEffect(() => {
    if (paymentMethod !== 'point' || !orderNumber) {
      navigate('/jraum/review', { replace: true });
      return;
    }
    const id = window.setTimeout(() => navigate('/jraum/complete', { replace: true }), 1200);
    return () => window.clearTimeout(id);
  }, [paymentMethod, orderNumber, navigate]);

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-5rem)] max-w-md flex-col items-center justify-center gap-6 p-6 text-center">
      <h1 className="text-3xl font-semibold">결제 처리 중</h1>
      <p className="text-lg text-muted-foreground">원장에 기록을 남기고 있습니다</p>
      <div className="flex w-full flex-col gap-3">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-12 w-full" />
      </div>
    </div>
  );
}
