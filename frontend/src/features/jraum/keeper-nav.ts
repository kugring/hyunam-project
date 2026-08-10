import {
  ClipboardList,
  Coffee,
  Coins,
  FileClock,
  LayoutGrid,
  ListChecks,
  Receipt,
  Settings,
  Tags,
  Users,
  Wallet,
} from 'lucide-react';
import type { ComponentType } from 'react';

/*
 * 카페지기 내비게이션 — 사이드바·하단 탭바·「더보기」가 공유하는 단일 원천 (J-07b)
 *
 * 왜 그룹으로 나누는가
 *   11개를 세로로 나열하면 "무엇을 먼저 볼지"를 화면이 알려주지 않는다.
 *   카페지기의 하루는 **지금 처리할 것**과 나머지로 갈린다. 그 구분을 IA에 넣는다.
 *
 * 왜 「지금」이 정확히 4개인가
 *   폰 하단 탭바 칸이 4개 + 「더보기」다 (D6). 11칸짜리 탭바는 만들지 않는다.
 *   그래서 「지금」 그룹이 곧 탭바가 되도록 4개로 맞췄다 — 화면 크기가
 *   정보 구조를 정한 게 아니라, 우선순위가 이미 4개였다.
 */

export type KeeperNavItem = {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  /** `/jraum/keeper` 자신만 활성으로 볼지 */
  end?: boolean;
};

export type KeeperNavGroup = {
  id: string;
  label: string;
  items: KeeperNavItem[];
};

export const KEEPER_NAV: KeeperNavGroup[] = [
  {
    id: 'now',
    label: '지금',
    items: [
      { to: '/jraum/keeper', label: '작업 현황', icon: LayoutGrid, end: true },
      { to: '/jraum/keeper/orders', label: '주문', icon: ClipboardList },
      { to: '/jraum/keeper/cash-requests', label: '현금 확인', icon: Coins },
      { to: '/jraum/keeper/point-charges', label: '충전 요청', icon: Wallet },
    ],
  },
  {
    id: 'catalog',
    label: '판매',
    items: [
      { to: '/jraum/keeper/menus', label: '메뉴', icon: Coffee },
      { to: '/jraum/keeper/options', label: '옵션', icon: ListChecks },
      { to: '/jraum/keeper/promotions', label: '프로모션', icon: Tags },
    ],
  },
  {
    id: 'records',
    label: '기록',
    items: [
      { to: '/jraum/keeper/accounts', label: '계정', icon: Users },
      { to: '/jraum/keeper/ledger', label: '원장', icon: Receipt },
      { to: '/jraum/keeper/audit', label: '감사 로그', icon: FileClock },
    ],
  },
  {
    id: 'ops',
    label: '설정',
    items: [{ to: '/jraum/keeper/settings', label: '설정', icon: Settings }],
  },
];

/** 폰 하단 탭바에 노출할 4개 = 「지금」 그룹 */
export const KEEPER_TABBAR = KEEPER_NAV[0].items;

/** 「더보기」 Sheet에 들어갈 나머지 그룹 */
export const KEEPER_MORE = KEEPER_NAV.slice(1);
