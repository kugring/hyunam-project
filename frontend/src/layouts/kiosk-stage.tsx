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
        variant === 'fill' ? 'h-dvh overflow-hidden' : 'min-h-dvh',
        className,
      )}
    >
      <div className={cn('flex min-h-0 flex-1 flex-col', contentClassName)}>{children}</div>
      {stickyBar != null ? <div data-slot="sticky-bar">{stickyBar}</div> : null}
      {overlay != null ? <div data-slot="overlay">{overlay}</div> : null}
    </div>
  );
}
