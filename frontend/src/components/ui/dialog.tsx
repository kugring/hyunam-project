import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/*
 * Dialog
 * 기준 문서: 현암교회-컴포넌트.md §7 · 현암교회-디자인토큰.md §5
 *
 * 위치는 flex 중앙 래퍼가 잡고, Content는 scale/opacity만 애니메한다.
 * top/left 50% + translate(-50%)와 transform 애니메이션을 같이 쓰면
 * 좌상단에서 튀는 현상이 난다.
 */

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
export const DialogPortal = DialogPrimitive.Portal;

export function DialogOverlay({ className, ...props }: ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        'fixed inset-0 z-50 bg-black/50',
        'data-[state=open]:[animation:overlay-in_var(--duration-base)_var(--ease-out)_both]',
        'data-[state=closed]:[animation:overlay-out_var(--duration-fast)_var(--ease-in)_both]',
        className,
      )}
      {...props}
    />
  );
}

export function DialogContent({
  className,
  children,
  showClose = true,
  overlayClassName,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content> & {
  showClose?: boolean;
  overlayClassName?: string;
}) {
  return (
    <DialogPortal>
      <DialogOverlay className={overlayClassName} />
      <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4">
        <DialogPrimitive.Content
          data-slot="dialog-content"
          className={cn(
            'pointer-events-auto relative z-50 flex w-full max-w-lg flex-col gap-4',
            'rounded-xl border border-border bg-popover p-5 text-popover-foreground lg:gap-6 lg:p-7',
            'origin-center',
            'data-[state=open]:[animation:dialog-in_var(--duration-base)_var(--ease-out)_both]',
            'data-[state=closed]:[animation:dialog-out_var(--duration-fast)_var(--ease-in)_both]',
            className,
          )}
          {...props}
        >
          {children}
          {showClose && (
            <DialogPrimitive.Close
              className="absolute top-4 right-4 rounded-sm opacity-70 transition-opacity hover:opacity-100"
              aria-label="닫기"
            >
              <X className="size-5" />
            </DialogPrimitive.Close>
          )}
        </DialogPrimitive.Content>
      </div>
    </DialogPortal>
  );
}

export function DialogHeader({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="dialog-header" className={cn('flex flex-col gap-1.5', className)} {...props} />;
}

export function DialogFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...props}
    />
  );
}

export function DialogTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title className={cn('text-lg font-semibold lg:text-xl', className)} {...props} />;
}

export function DialogDescription({ className, ...props }: ComponentProps<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn('text-base text-muted-foreground', className)} {...props} />;
}
