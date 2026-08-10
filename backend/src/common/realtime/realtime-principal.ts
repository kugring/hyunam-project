export type RealtimePrincipal =
  | {
      kind: 'user';
      userId: bigint;
      sessionId: bigint;
    }
  | {
      kind: 'pin';
      cafeAccountId: bigint;
      type: 'pin_setup' | 'point_order';
      tokenId: string;
    }
  | {
      kind: 'kiosk';
      clientKey: string;
      tokenId: string;
    };

export const REALTIME_SOCKET_PRINCIPAL = 'hyunam.realtime.principal';
