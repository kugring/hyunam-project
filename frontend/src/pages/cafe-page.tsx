import { useState } from 'react';
import { Section } from '@/pages/section';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CafeAccountForm, type CafeAccountFormValue } from '@/components/cafe/cafe-account-form';
import { LedgerAmount } from '@/components/cafe/ledger-amount';
import { MenuAvailabilityAction } from '@/components/cafe/menu-availability-action';
import { OrderCard } from '@/components/cafe/order-card';
import { OrderStatusBadge, type OrderStatus } from '@/components/cafe/order-status';

/* 카페지기 컴포넌트 검수. 상태별로 어떤 동작이 노출되는지 보는 것이 핵심이다. */

const STATUSES: OrderStatus[] = ['WAITING', 'COMPLETED', 'CANCELLED', 'REFUNDED'];

const LEDGER = [
  { id: '1', label: '포인트 충전 (카카오페이)', at: '2026-08-01T10:15:00+09:00', amount: 10000 },
  { id: '2', label: '아이스 아메리카노 외 1건', at: '2026-08-02T14:30:00+09:00', amount: -4500 },
  { id: '3', label: '소금빵 외 2건', at: '2026-08-03T09:00:00+09:00', amount: -7000 },
];

export function CafePage() {
  const [stopped, setStopped] = useState(false);
  const [account, setAccount] = useState<CafeAccountFormValue>({
    name: '임재혁',
    nickname: '쿠그링',
    email: 'wogur8243@naver.com',
    phoneNumber: '010-3094-8243',
    positionId: 'member',
    pin: '',
    isBarista: false,
  });

  return (
    <div className="flex flex-col gap-10">
      <Section title="OrderStatusBadge" note="상태는 정확히 넷이다. 승인·거절은 존재하지 않는다.">
        <div className="flex flex-wrap gap-2">
          {STATUSES.map((s) => (
            <OrderStatusBadge key={s} status={s} />
          ))}
        </div>
      </Section>

      <Section title="OrderCard · OrderActionBar" note="상태마다 허용되는 동작만 나타난다. CANCELLED·REFUNDED에는 아무 동작도 없다.">
        <div className="flex flex-col gap-3">
          {STATUSES.map((status) => (
            <OrderCard
              key={status}
              orderNumber="A-1042"
              status={status}
              ordererLabel={status === 'WAITING' ? '임재혁' : '김민서'}
              paymentLabel="포인트 결제"
              orderedAt="2026-08-03T13:24:00+09:00"
              total={8500}
              lines={[
                { id: 'l1', nameSnapshot: '따뜻한 아메리카노', optionSummarySnapshot: '기본 사이즈', temperature: 'hot', quantity: 1 },
                { id: 'l2', nameSnapshot: '차가운 아메리카노', optionSummarySnapshot: '라지 · 샷 추가', temperature: 'cold', quantity: 2 },
              ]}
              onAction={() => {}}
            />
          ))}
        </div>
      </Section>

      <Section title="MenuAvailabilityAction" note="시안의 '비활성화' 체크박스를 대체한다. is_active가 아니라 deleted_at 기반이다.">
        <MenuAvailabilityAction
          menuName="따뜻한 아메리카노"
          stopped={stopped}
          onStop={async () => { await new Promise((r) => setTimeout(r, 400)); setStopped(true); }}
          onResume={async () => { await new Promise((r) => setTimeout(r, 400)); setStopped(false); }}
        />
      </Section>

      <Section title="LedgerAmount" note="부호를 문자로 함께 찍어 색을 구분하지 못해도 방향을 알 수 있다.">
        <Card className="max-w-md">
          <CardHeader><CardTitle>나의 포인트 내역</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3">
            {LEDGER.map((row) => (
              <div key={row.id} className="flex items-center justify-between gap-3">
                <div className="flex flex-col">
                  <span className="text-base">{row.label}</span>
                  <span className="text-xs text-muted-foreground">{row.at.slice(0, 10).replace(/-/g, '.')}</span>
                </div>
                <LedgerAmount amount={row.amount} />
              </div>
            ))}
          </CardContent>
        </Card>
      </Section>

      <Section title="CafeAccountForm" note="시안 ⑦과 달리 포인트 입력란과 회원 번호가 없다. 이유는 폼 안내 문구에 있다.">
        <Card className="max-w-xl">
          <CardContent className="pt-6">
            <CafeAccountForm
              value={account}
              onChange={setAccount}
              positions={[
                { id: 'member', label: '성도' },
                { id: 'deacon', label: '집사' },
                { id: 'pastor', label: '목사' },
              ]}
            />
          </CardContent>
        </Card>
      </Section>
    </div>
  );
}
