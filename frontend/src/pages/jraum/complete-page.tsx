import { useNavigate } from 'react-router-dom';
import { OrderResultPanel } from '@/components/kiosk/order-result-panel';
import { quoteFixture } from '@/features/jraum/kiosk-fixtures';
import { useKioskSession } from '@/features/jraum/kiosk-session';

export function JraumCompletePage() {
  const navigate = useNavigate();
  const { lines, reset } = useKioskSession();
  const quote = quoteFixture(lines);

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center p-6">
      <OrderResultPanel
        status="success"
        lines={lines.map((l) => ({ name: l.name, quantity: l.quantity }))}
        total={quote.total}
        queueAhead={2}
        autoReturnSeconds={8}
        onReturn={() => {
          reset();
          navigate('/jraum/start', { replace: true });
        }}
      />
    </div>
  );
}
