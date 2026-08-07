import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type SurfacePanelProps = {
  children: ReactNode;
  className?: string;
  /** inset=오목한 웰, raised=기본 융기 패널 */
  tone?: 'raised' | 'inset' | 'soft';
};

/** Worship 리스트·표를 감싸는 융기 면. 제네릭 카드 벽 대신 하나의 패널 안에 행을 둔다. */
export function SurfacePanel({ children, className, tone = 'raised' }: SurfacePanelProps) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-2xl',
        tone === 'raised' && 'bg-surface-raised shadow-panel ring-1 ring-border/60',
        tone === 'inset' && 'bg-surface-sunken ring-1 ring-border/50',
        tone === 'soft' && 'bg-area-worship-chip/85 shadow-raised ring-1 ring-area-worship/35',
        className,
      )}
    >
      {children}
    </div>
  );
}
