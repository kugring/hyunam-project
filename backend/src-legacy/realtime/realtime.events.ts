/** Socket.IO 이벤트 이름 (기술스펙 §5.1). */
export const RealtimeEvent = {
  ORDER_CREATED: 'order:created',
  ORDER_UPDATED: 'order:updated',
  QUEUE_UPDATED: 'queue:updated',
  POINT_CHARGE_REQUESTED: 'pointCharge:requested',
  POINT_CHARGE_RESOLVED: 'pointCharge:resolved',
  CASH_REQUEST: 'cash:request',
  CASH_WAITING: 'cash:waiting',
  CASH_CONFIRM: 'cash:confirm',
  CASH_DECLINE: 'cash:decline',
  CASH_RESOLVED: 'cash:resolved',
  ORDER_TTS: 'order:tts',
  MENU_UPDATED: 'menu:updated',
} as const;

/** Room 이름 규칙 (계층구조 §5). */
export const Room = {
  keeper: () => 'keeper',
  user: (userId: string) => `user:${userId}`,
  kiosk: (sessionId: string) => `kiosk:${sessionId}`,
};
