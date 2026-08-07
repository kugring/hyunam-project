import * as SheetPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/*
 * Sheet — 모바일 네비·필터 패널.
 * Dialog와 같은 Radix Dialog primitive를 쓰되 측면 슬라이드로 배치한다.
 */

export const Sheet = SheetPrimitive.Root;
export const SheetTrigger = SheetPrimitive.Trigger;
export const SheetClose = SheetPrimitive.Close;
export const SheetPortal = SheetPrimitive.Portal;

export function SheetOverlay({ className, ...props }: ComponentProps<typeof SheetPrimitive.Overlay>) {
  return (
    <SheetPrimitive.Overlay
      data-slot="sheet-overlay"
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

const sideClasses = {
  right: 'inset-y-0 right-0 h-full w-full max-w-sm border-l',
  left: 'inset-y-0 left-0 h-full w-full max-w-sm border-r',
  top: 'inset-x-0 top-0 w-full border-b',
  bottom: 'inset-x-0 bottom-0 w-full border-t',
} as const;

const sideMotion = {
  right: {
    open: 'data-[state=open]:[animation:sheet-in-right_var(--duration-base)_var(--ease-out)_both]',
    closed: 'data-[state=closed]:[animation:sheet-out-right_var(--duration-fast)_var(--ease-in)_both]',
  },
  left: {
    open: 'data-[state=open]:[animation:sheet-in-left_var(--duration-base)_var(--ease-out)_both]',
    closed: 'data-[state=closed]:[animation:sheet-out-left_var(--duration-fast)_var(--ease-in)_both]',
  },
  top: {
    open: 'data-[state=open]:[animation:sheet-in-top_var(--duration-base)_var(--ease-out)_both]',
    closed: 'data-[state=closed]:[animation:sheet-out-top_var(--duration-fast)_var(--ease-in)_both]',
  },
  bottom: {
    open: 'data-[state=open]:[animation:sheet-in-bottom_var(--duration-base)_var(--ease-out)_both]',
    closed: 'data-[state=closed]:[animation:sheet-out-bottom_var(--duration-fast)_var(--ease-in)_both]',
  },
} as const;

export function SheetContent({
  className,
  children,
  side = 'right',
  showClose = true,
  ...props
}: ComponentProps<typeof SheetPrimitive.Content> & {
  side?: keyof typeof sideClasses;
  showClose?: boolean;
}) {
  return (
    <SheetPortal>
      <SheetOverlay />
      <SheetPrimitive.Content
        data-slot="sheet-content"
        className={cn(
          'fixed z-50 flex flex-col gap-4 bg-popover p-5 text-popover-foreground shadow-lg',
          'border-border',
          sideClasses[side],
          sideMotion[side].open,
          sideMotion[side].closed,
          className,
        )}
        {...props}
      >
        {children}
        {showClose && (
          <SheetPrimitive.Close
            className="absolute top-4 right-4 rounded-sm opacity-70 transition-opacity hover:opacity-100"
            aria-label="닫기"
          >
            <X className="size-5" />
          </SheetPrimitive.Close>
        )}
      </SheetPrimitive.Content>
    </SheetPortal>
  );
}

export function SheetHeader({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="sheet-header" className={cn('flex flex-col gap-1.5 pr-8', className)} {...props} />;
}

export function SheetFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn('mt-auto flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...props}
    />
  );
}

export function SheetTitle({ className, ...props }: ComponentProps<typeof SheetPrimitive.Title>) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn('text-lg font-semibold', className)}
      {...props}
    />
  );
}

export function SheetDescription({
  className,
  ...props
}: ComponentProps<typeof SheetPrimitive.Description>) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn('text-base text-muted-foreground', className)}
      {...props}
    />
  );
}
