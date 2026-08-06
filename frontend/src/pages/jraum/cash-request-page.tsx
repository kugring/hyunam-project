import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CashRequestCountdown } from '@/components/kiosk/cash-request-countdown';
import { PricingSummary } from '@/components/kiosk/pricing-summary';
import { Button } from '@/components/ui/button';
import { quoteFixture } from '@/jraum/kiosk-fixtures';
import { useKioskSession } from '@/jraum/kiosk-session';

export function JraumCashRequestPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { callName, lines, cashRequestId, setOrderNumber } = useKioskSession();
  const [expired, setExpired] = useState(false);

  const expiresAt = useMemo(() => {
    const t = new Date();
    t.setMinutes(t.getMinutes() + 5);
    return t.toISOString();
  }, []);

  const quote = quoteFixture(lines);
  const requestId = id ?? cashRequestId;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-5rem)] max-w-lg flex-col gap-6 p-6">
      <div>
        <h1 className="text-3xl font-semibold">현금 수납 대기</h1>
        <p className="mt-1 text-muted-foreground">
          호출명 <span className="font-semibold text-foreground">{callName || '—'}</span>
          으로 카페지기에게 요청했습니다
        </p>
      </div>

      <CashRequestCountdown expiresAt={expiresAt} onExpire={() => setExpired(true)} />
      <PricingSummary
        total={quote.total}
        lines={[{ label: `메뉴 ${quote.lineCount}개`, amount: quote.total }]}
      />

      <p className="text-sm text-muted-foreground">요청 번호 {requestId}</p>

      {expired ? (
        <p role="alert" className="text-base text-destructive-text">
          5분이 지나 가격 보장이 만료되었습니다. 처음부터 다시 주문해 주세요.
        </p>
      ) : (
        <p className="text-base text-muted-foreground">
          카페지기가 수납을 확인하면 주문이 확정됩니다. (P7 연동 · 지금은 검수용 버튼)
        </p>
      )}

      <div className="mt-auto flex flex-col gap-2">
        {!expired && (
          <Button
            size="lg"
            onClick={() => {
              setOrderNumber(`C-${String(requestId).slice(-6)}`);
              navigate('/jraum/complete');
            }}
          >
            수납 확인됨(검수)
          </Button>
        )}
        <Button variant="outline" size="md" onClick={() => navigate('/jraum/start')}>
          처음으로
        </Button>
      </div>
    </div>
  );
}
