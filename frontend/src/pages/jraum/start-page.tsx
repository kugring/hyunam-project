import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { KioskStartSettings } from '@/components/kiosk/kiosk-start-settings';
import { PaymentMethodCard } from '@/components/kiosk/payment-method-card';
import { PinDialog } from '@/components/kiosk/pin-dialog';
import { useKioskSession } from '@/features/jraum/kiosk-session';
import { KioskStage } from '@/layouts/kiosk-stage';

type StartLocationState = { openPin?: boolean };

/**
 * 키오스크 시작 = 결제수단 선택.
 * 포인트 → PIN Dialog. 현금 → 메뉴. `/jraum/payment`·`/jraum/pin` → 여기로 통합.
 */
export function JraumStartPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { reset, setPaymentMethod } = useKioskSession();
  const [pinOpen, setPinOpen] = useState(false);

  useEffect(() => {
    const state = location.state as StartLocationState | null;
    if (!state?.openPin) return;
    reset();
    setPaymentMethod('point');
    setPinOpen(true);
    navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, navigate, reset, setPaymentMethod]);

  return (
    <KioskStage variant="fill" className="bg-background">
      <div className="relative flex h-full flex-col overflow-hidden">
        <KioskStartSettings className="absolute top-4 left-4 z-40 lg:top-6 lg:left-6" />

        <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 pb-[22%] pt-10 lg:px-10">
          <PaymentMethodCard
            onSelect={(method) => {
              reset();
              setPaymentMethod(method);
              if (method === 'point') {
                setPinOpen(true);
                return;
              }
              navigate('/jraum/menu');
            }}
          />
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-0" aria-hidden>
          <img alt="" src="/jraum/start-landscape.svg" className="h-[min(38vh,320px)] w-full object-cover object-bottom" />
          <div className="absolute inset-x-0 bottom-[12%] flex flex-col items-center gap-1 text-center">
            <p className="text-2xl tracking-tight text-foreground/90 lg:text-3xl">
              전주현암교회
            </p>
            <p className="text-xl tracking-wide text-area-jraum-text lg:text-2xl">
              제이라움
            </p>
          </div>
        </div>
      </div>

      <PinDialog
        open={pinOpen}
        onOpenChange={setPinOpen}
        onSuccess={() => navigate('/jraum/menu', { replace: true })}
      />
    </KioskStage>
  );
}
