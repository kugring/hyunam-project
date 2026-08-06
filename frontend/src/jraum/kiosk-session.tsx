import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { CartLineItem } from '@/components/kiosk/cart-panel';
import type { PaymentMethod } from '@/components/kiosk/payment-method-card';
import { INITIAL_CART } from '@/jraum/kiosk-fixtures';

const STORAGE_KEY = 'hyunam.kiosk.session.v1';

export type KioskAccount = {
  id: string;
  name: string;
  /** 표시용 포인트 잔액(number). API 연동 시 string으로 교체. */
  balance: number;
};

export type KioskSessionState = {
  paymentMethod: PaymentMethod | null;
  account: KioskAccount | null;
  lines: CartLineItem[];
  callName: string;
  cashRequestId: string | null;
  orderNumber: string | null;
};

type KioskSessionApi = KioskSessionState & {
  setPaymentMethod: (method: PaymentMethod) => void;
  setAccount: (account: KioskAccount | null) => void;
  setLines: (lines: CartLineItem[] | ((prev: CartLineItem[]) => CartLineItem[])) => void;
  setCallName: (name: string) => void;
  setCashRequestId: (id: string | null) => void;
  setOrderNumber: (n: string | null) => void;
  reset: () => void;
};

const DEFAULT: KioskSessionState = {
  paymentMethod: null,
  account: null,
  lines: INITIAL_CART,
  callName: '',
  cashRequestId: null,
  orderNumber: null,
};

const KioskSessionContext = createContext<KioskSessionApi | null>(null);

function load(): KioskSessionState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT;
    return { ...DEFAULT, ...JSON.parse(raw) } as KioskSessionState;
  } catch {
    return DEFAULT;
  }
}

function save(state: KioskSessionState) {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function KioskSessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<KioskSessionState>(() =>
    typeof sessionStorage === 'undefined' ? DEFAULT : load(),
  );

  const api = useMemo<KioskSessionApi>(() => {
    const commit = (next: KioskSessionState) => {
      setState(next);
      save(next);
    };

    return {
      ...state,
      setPaymentMethod: (paymentMethod) => commit({ ...state, paymentMethod }),
      setAccount: (account) => commit({ ...state, account }),
      setLines: (lines) => {
        const nextLines = typeof lines === 'function' ? lines(state.lines) : lines;
        commit({ ...state, lines: nextLines });
      },
      setCallName: (callName) => commit({ ...state, callName }),
      setCashRequestId: (cashRequestId) => commit({ ...state, cashRequestId }),
      setOrderNumber: (orderNumber) => commit({ ...state, orderNumber }),
      reset: () => commit({ ...DEFAULT, lines: [] }),
    };
  }, [state]);

  return <KioskSessionContext.Provider value={api}>{children}</KioskSessionContext.Provider>;
}

export function useKioskSession(): KioskSessionApi {
  const ctx = useContext(KioskSessionContext);
  if (!ctx) throw new Error('KioskSessionProvider 안에서만 사용할 수 있다.');
  return ctx;
}
