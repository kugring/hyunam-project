import type { OrderSnapshotLine } from '@/components/cafe/order-card';
import type { OrderStatus } from '@/components/cafe/order-status';

export type KeeperOrder = {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  ordererLabel: string;
  paymentLabel: string;
  paymentMethod: 'POINT' | 'CASH';
  orderedAt: string;
  total: number;
  lines: OrderSnapshotLine[];
};

export type CashRequestStatus = 'WAITING' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED';

export type KeeperCashRequest = {
  id: string;
  callName: string;
  status: CashRequestStatus;
  total: number;
  createdAt: string;
  expiresAt: string;
  summary: string;
};

export type KeeperAccount = {
  id: string;
  displayName: string;
  kind: 'PERSONAL' | 'GROUP';
  balance: number;
  isKeeper: boolean;
  deleted: boolean;
};

export type PointChargeStatus = 'WAITING' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED';

export type KeeperPointCharge = {
  id: string;
  accountName: string;
  amount: number;
  status: PointChargeStatus;
  createdAt: string;
  expiresAt: string;
};

export type LedgerRow = {
  id: string;
  label: string;
  source: string;
  at: string;
  amount: number;
};

export const KEEPER_ORDERS: KeeperOrder[] = [
  {
    id: '501',
    orderNumber: 'A-1042',
    status: 'WAITING',
    ordererLabel: '임재혁',
    paymentLabel: '포인트 결제',
    paymentMethod: 'POINT',
    orderedAt: '2026-08-06T14:10:00+09:00',
    total: 8500,
    lines: [
      {
        id: 'l1',
        nameSnapshot: '따뜻한 아메리카노',
        optionSummarySnapshot: '기본 사이즈',
        temperature: 'hot',
        quantity: 1,
      },
      {
        id: 'l2',
        nameSnapshot: '차가운 아메리카노',
        optionSummarySnapshot: '라지 · 샷 추가',
        temperature: 'cold',
        quantity: 2,
      },
    ],
  },
  {
    id: '502',
    orderNumber: 'A-1043',
    status: 'WAITING',
    ordererLabel: '김민서',
    paymentLabel: '현금 결제',
    paymentMethod: 'CASH',
    orderedAt: '2026-08-06T14:12:00+09:00',
    total: 4500,
    lines: [
      {
        id: 'l3',
        nameSnapshot: '차가운 카페라떼',
        optionSummarySnapshot: '기본 사이즈',
        temperature: 'cold',
        quantity: 1,
      },
    ],
  },
  {
    id: '503',
    orderNumber: 'A-1038',
    status: 'COMPLETED',
    ordererLabel: '홍길동',
    paymentLabel: '포인트 결제',
    paymentMethod: 'POINT',
    orderedAt: '2026-08-06T13:40:00+09:00',
    total: 7000,
    lines: [
      {
        id: 'l4',
        nameSnapshot: '뜨거운 카페모카',
        temperature: 'hot',
        quantity: 1,
      },
      {
        id: 'l5',
        nameSnapshot: '소금빵',
        quantity: 2,
      },
    ],
  },
  {
    id: '504',
    orderNumber: 'A-1030',
    status: 'CANCELLED',
    ordererLabel: '이서연',
    paymentLabel: '포인트 결제',
    paymentMethod: 'POINT',
    orderedAt: '2026-08-06T12:05:00+09:00',
    total: 3500,
    lines: [
      {
        id: 'l6',
        nameSnapshot: '뜨거운 아메리카노',
        temperature: 'hot',
        quantity: 1,
      },
    ],
  },
  {
    id: '505',
    orderNumber: 'A-1022',
    status: 'REFUNDED',
    ordererLabel: '박준호',
    paymentLabel: '포인트 결제',
    paymentMethod: 'POINT',
    orderedAt: '2026-08-05T16:20:00+09:00',
    total: 4000,
    lines: [
      {
        id: 'l7',
        nameSnapshot: '차가운 초코라떼',
        temperature: 'cold',
        quantity: 1,
      },
    ],
  },
];

function plusMinutes(iso: string, minutes: number): string {
  return new Date(new Date(iso).getTime() + minutes * 60_000).toISOString();
}

/*
 * WAITING 요청의 기준 시각은 **화면을 여는 시점**이다 (J-07e).
 *
 * 고정 문자열('2026-08-06T14:15')이었을 때는 그 날짜가 지나는 순간부터 대기 요청이
 * 전부 「만료됨」으로 굳었다. 홈의 만료 큐도 임박 표시도 영영 나오지 않는다 —
 * 5분짜리 상태를 고정 시각으로 만들면 fixture가 화면에 대해 거짓말을 한다.
 *
 * 이미 만료된 행은 아래에 고정 리터럴로 따로 둔다. 그건 지나간 게 맞다.
 */
const now = new Date().toISOString();

export const KEEPER_CASH_REQUESTS: KeeperCashRequest[] = [
  {
    id: '901',
    callName: '김민서',
    status: 'WAITING',
    total: 4500,
    createdAt: now,
    expiresAt: plusMinutes(now, 5),
    summary: '차가운 카페라떼 1잔',
  },
  {
    id: '900',
    callName: '최유진',
    status: 'EXPIRED',
    total: 3500,
    createdAt: '2026-08-06T13:50:00+09:00',
    expiresAt: '2026-08-06T13:55:00+09:00',
    summary: '뜨거운 아메리카노 1잔',
  },
];

export const KEEPER_ACCOUNTS: KeeperAccount[] = [
  {
    id: '41',
    displayName: '임재혁',
    kind: 'PERSONAL',
    balance: 92000,
    isKeeper: true,
    deleted: false,
  },
  {
    id: '42',
    displayName: '김민서',
    kind: 'PERSONAL',
    balance: 12500,
    isKeeper: false,
    deleted: false,
  },
  {
    id: '80',
    displayName: '청년부',
    kind: 'GROUP',
    balance: 50000,
    isKeeper: false,
    deleted: false,
  },
  {
    id: '43',
    displayName: '보관계정',
    kind: 'PERSONAL',
    balance: 0,
    isKeeper: false,
    deleted: true,
  },
];

export const KEEPER_POINT_CHARGES: KeeperPointCharge[] = [
  {
    id: '701',
    accountName: '임재혁',
    amount: 10000,
    status: 'WAITING',
    createdAt: now,
    expiresAt: plusMinutes(now, 5),
  },
  {
    id: '700',
    accountName: '청년부',
    amount: 30000,
    status: 'COMPLETED',
    createdAt: '2026-08-06T11:00:00+09:00',
    expiresAt: '2026-08-06T11:05:00+09:00',
  },
];

export const KEEPER_LEDGER: LedgerRow[] = [
  {
    id: '1',
    label: '포인트 충전',
    source: 'POINT_CHARGE',
    at: '2026-08-06T11:00:00+09:00',
    amount: 30000,
  },
  {
    id: '2',
    label: '아이스 아메리카노 외 1건',
    source: 'CAFE_ORDER',
    at: '2026-08-06T13:40:00+09:00',
    amount: -7000,
  },
  {
    id: '3',
    label: '수동 조정',
    source: 'LEDGER_ADJUST',
    at: '2026-08-05T18:00:00+09:00',
    amount: 1000,
  },
];

export function findKeeperOrder(id: string): KeeperOrder | undefined {
  return KEEPER_ORDERS.find((o) => o.id === id);
}
