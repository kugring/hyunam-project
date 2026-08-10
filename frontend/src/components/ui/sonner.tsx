import { Toaster as SonnerToaster, toast } from 'sonner';
import { cn } from '@/lib/utils';

type ToasterProps = {
  className?: string;
};

/**
 * Sonner 토스트 래퍼.
 * Semantic 토큰으로 toast 표면을 맞춘다. App 루트에 1회만 마운트한다.
 */
export function Toaster({ className }: ToasterProps) {
  return (
    <SonnerToaster
      theme="light"
      className={cn('toaster group font-sans', className)}
      toastOptions={{
        classNames: {
          toast:
            'group toast group-[.toaster]:bg-card group-[.toaster]:text-card-foreground group-[.toaster]:border-border group-[.toaster]:shadow-md',
          description: 'group-[.toast]:text-muted-foreground',
          actionButton:
            'group-[.toast]:bg-primary group-[.toast]:text-primary-foreground',
          cancelButton: 'group-[.toast]:bg-muted group-[.toast]:text-muted-foreground',
          error: 'group-[.toaster]:bg-destructive-bg group-[.toaster]:text-destructive-text',
          success: 'group-[.toaster]:bg-success-bg group-[.toaster]:text-success-text',
        },
      }}
    />
  );
}

export { toast };
