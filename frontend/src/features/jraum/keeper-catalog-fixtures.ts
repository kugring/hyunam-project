export type KeeperMenu = {
  id: string;
  name: string;
  category: string;
  price: number;
  stopped: boolean;
};

export type KeeperOptionGroup = {
  id: string;
  name: string;
  required: boolean;
  minSelect: number;
  maxSelect: number;
  options: { id: string; name: string; priceDelta: number }[];
};

export type KeeperPromotion = {
  id: string;
  name: string;
  summary: string;
  startsAt: string;
  endsAt: string;
  deleted: boolean;
};

export type CafeSettingRow = {
  key: string;
  label: string;
  value: string;
  hint: string;
};

export type AuditRow = {
  id: string;
  at: string;
  actor: string;
  action: string;
  target: string;
};

export const KEEPER_MENUS: KeeperMenu[] = [
  { id: 'm1', name: '뜨거운 아메리카노', category: '커피', price: 3500, stopped: false },
  { id: 'm2', name: '차가운 아메리카노', category: '커피', price: 3500, stopped: false },
  { id: 'm3', name: '뜨거운 카페라떼', category: '커피', price: 4000, stopped: true },
  { id: 'm4', name: '소금빵', category: '베이커리', price: 2500, stopped: false },
];

export const KEEPER_OPTION_GROUPS: KeeperOptionGroup[] = [
  {
    id: 'g1',
    name: '사이즈',
    required: true,
    minSelect: 1,
    maxSelect: 1,
    options: [
      { id: 'o1', name: '기본', priceDelta: 0 },
      { id: 'o2', name: '라지', priceDelta: 500 },
    ],
  },
  {
    id: 'g2',
    name: '샷',
    required: false,
    minSelect: 0,
    maxSelect: 2,
    options: [
      { id: 'o3', name: '샷 추가', priceDelta: 500 },
      { id: 'o4', name: '디카페인', priceDelta: 0 },
    ],
  },
];

export const KEEPER_PROMOTIONS: KeeperPromotion[] = [
  {
    id: 'p1',
    name: '주간 무료 음료',
    summary: '주 1회 아메리카노 무료(개인 계정)',
    startsAt: '2026-01-01T00:00:00+09:00',
    endsAt: '2026-12-31T23:59:59+09:00',
    deleted: false,
  },
  {
    id: 'p2',
    name: '여름 아이스 할인',
    summary: '차가운 음료 500원 할인',
    startsAt: '2026-06-01T00:00:00+09:00',
    endsAt: '2026-08-31T23:59:59+09:00',
    deleted: true,
  },
];

export const CAFE_SETTINGS: CafeSettingRow[] = [
  {
    key: 'tts_enabled',
    label: 'TTS 호출',
    value: 'true',
    hint: '주문 완료 시 호출명 음성',
  },
  {
    key: 'tts_voice',
    label: 'TTS 음성',
    value: 'ko-KR-Standard-A',
    hint: '배포 단계에 provider와 함께 확정',
  },
  {
    key: 'pin_max_attempts',
    label: 'PIN 최대 시도',
    value: '5',
    hint: '초과 시 잠금',
  },
  {
    key: 'charge_request_ttl_seconds',
    label: '충전 요청 TTL(초)',
    value: '300',
    hint: '5분',
  },
  {
    key: 'weekly_free_drink_enabled',
    label: '주간 무료 음료',
    value: 'true',
    hint: '프로모션 정책과 연동',
  },
];

export const KEEPER_AUDIT: AuditRow[] = [
  {
    id: 'a1',
    at: '2026-08-06T14:00:00+09:00',
    actor: '임재혁',
    action: 'ORDER_COMPLETE',
    target: 'CafeOrder 503',
  },
  {
    id: 'a2',
    at: '2026-08-06T11:05:00+09:00',
    actor: '임재혁',
    action: 'POINT_CHARGE_COMPLETE',
    target: 'PointChargeRequest 700',
  },
  {
    id: 'a3',
    at: '2026-08-05T18:00:00+09:00',
    actor: '관리자',
    action: 'LEDGER_ADJUST',
    target: 'LedgerEntry 3',
  },
];
