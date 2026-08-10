import { useEffect, useRef, useState } from 'react';

/*
 * 키오스크 유휴 복귀 (J-05 F1 · 확정값 D4)
 *
 * 왜 필요한가
 *   손님이 주문 중에 그냥 떠나면 PIN으로 인증된 계정명·보유 포인트·장바구니가
 *   화면에 무기한 남는다. 다음 손님이 그대로 남의 포인트로 결제할 수 있다.
 *   공용 단말에서 이건 UI 편의가 아니라 개인정보·결제 문제다.
 *
 * 접근성 (2.2.1 Timing Adjustable)
 *   시간 제한을 두려면 만료 **전에** 경고하고 연장 수단을 줘야 한다.
 *   그래서 60초 무동작 → 10초 경고(「계속하기」) → 초기화 2단으로 나눈다.
 *   경고 문구는 호출측이 dialog로 띄우고 카운트다운을 읽어 준다.
 *
 * 결제가 이미 넘어간 뒤에는 끈다 — 처리중·수납 대기 화면에서 타이머가 돌면
 * 카페지기를 기다리는 손님의 주문을 시스템이 스스로 취소해 버린다.
 * 호출측이 `enabled`로 그 구간을 막는다.
 */

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;

export type IdleResetOptions = {
  /** 무동작 몇 ms 뒤 경고를 띄우는가 */
  idleMs?: number;
  /** 경고 후 몇 ms 뒤 초기화하는가 */
  graceMs?: number;
  /** false면 타이머를 완전히 멈춘다(결제 처리중·수납 대기 등) */
  enabled?: boolean;
  /** grace까지 지난 뒤 실행 — 세션 reset + 시작 화면 이동 */
  onTimeout: () => void;
};

export type IdleResetState = {
  /** 경고 단계인가 */
  warning: boolean;
  /** 경고 단계에서 남은 초 */
  secondsLeft: number;
  /** 「계속하기」 — 경고를 접고 처음부터 다시 센다 */
  stay: () => void;
};

export function useIdleReset({
  idleMs = 60_000,
  graceMs = 10_000,
  enabled = true,
  onTimeout,
}: IdleResetOptions): IdleResetState {
  const [warning, setWarning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(Math.ceil(graceMs / 1000));

  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;
  /* 경고 중에는 화면 조작이 타이머를 되돌리면 안 된다.
     「계속하기」를 명시적으로 눌러야 연장된다 — 옷깃이 스쳐 연장되는 걸 막는다. */
  const warningRef = useRef(false);
  warningRef.current = warning;
  const [nonce, setNonce] = useState(0);

  /* 1단계: 무동작 감시 → 경고 */
  useEffect(() => {
    if (!enabled || warning) return;

    let timer = window.setTimeout(() => setWarning(true), idleMs);
    const bump = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setWarning(true), idleMs);
    };

    for (const type of ACTIVITY_EVENTS) {
      window.addEventListener(type, bump, { passive: true });
    }
    return () => {
      window.clearTimeout(timer);
      for (const type of ACTIVITY_EVENTS) window.removeEventListener(type, bump);
    };
  }, [enabled, warning, idleMs, nonce]);

  /* 2단계: 경고 카운트다운 → 초기화 */
  useEffect(() => {
    if (!enabled || !warning) return;

    const total = Math.ceil(graceMs / 1000);
    setSecondsLeft(total);
    const startedAt = Date.now();

    const id = window.setInterval(() => {
      const left = Math.ceil((graceMs - (Date.now() - startedAt)) / 1000);
      if (left <= 0) {
        window.clearInterval(id);
        setWarning(false);
        onTimeoutRef.current();
        return;
      }
      setSecondsLeft(left);
    }, 250);

    return () => window.clearInterval(id);
  }, [enabled, warning, graceMs]);

  /* enabled가 꺼지면 경고도 접는다 — 결제로 넘어간 화면에 경고가 남지 않게 */
  useEffect(() => {
    if (!enabled) setWarning(false);
  }, [enabled]);

  return {
    warning,
    secondsLeft,
    stay: () => {
      setWarning(false);
      setNonce((n) => n + 1);
    },
  };
}
