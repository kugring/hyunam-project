import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type KioskStageProps = {
  children: ReactNode;
  /** 하단 sticky 액션바(선택). 호출측이 내용·스타일을 소유한다. */
  stickyBar?: ReactNode;
  /** 스테이지 위 오버레이·다이얼로그 슬롯(선택). */
  overlay?: ReactNode;
  /** `fill`: 메뉴·IDLE 등 뷰포트 고정. `default`: min-h-dvh 컬럼. */
  variant?: 'default' | 'fill';
  className?: string;
  contentClassName?: string;
};

/**
 * T-KioskStage — 키오스크 단계 화면 골격.
 * 채널 chrome은 KioskLayout. 한 화면 한 일, 스크롤 랜딩 금지.
 */
export function KioskStage({
  children,
  stickyBar,
  overlay,
  variant = 'default',
  className,
  contentClassName,
}: KioskStageProps) {
  return (
    <div
      data-template="T-KioskStage"
      className={cn(
        'relative flex flex-col',
        /*
         * fill은 키오스크 프레임(1180×820)을 꽉 채운다. 다만 `overflow-hidden`을
         * 무조건 걸면 200% 확대 시(뷰포트 590×410 상당) 2패널이 세로로 쌓이면서
         * 장바구니와 결제 버튼이 잘려 도달할 수 없다 (1.4.10 Reflow · J-03).
         * 태블릿 가로 폭(lg) 위에서만 고정하고, 그 아래는 스크롤을 허용한다.
         */
        variant === 'fill'
          ? 'min-h-dvh overflow-y-auto lg:h-dvh lg:overflow-hidden'
          : 'min-h-dvh',
        className,
      )}
    >
      <div className={cn('flex min-h-0 flex-1 flex-col', contentClassName)}>{children}</div>
      {stickyBar != null ? <div data-slot="sticky-bar">{stickyBar}</div> : null}
      {overlay != null ? <div data-slot="overlay">{overlay}</div> : null}
    </div>
  );
}
