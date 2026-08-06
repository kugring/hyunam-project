import type { ReactNode } from 'react';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { ForbiddenState } from '@/components/ui/forbidden-state';
import { Skeleton } from '@/components/ui/skeleton';

export type PageStatusKind = 'loading' | 'empty' | 'error' | 'forbidden' | 'ready';

type PageStatusProps = {
  status: PageStatusKind;
  children?: ReactNode;
  loading?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  errorTitle?: string;
  errorDescription?: string;
  errorAction?: ReactNode;
  forbiddenTitle?: string;
  forbiddenDescription?: string;
  forbiddenAction?: ReactNode;
};

/**
 * 페이지 상태 슬롯.
 * ready일 때만 children을 그리고, 그 외에는 공통 피드백 UI를 쓴다.
 */
export function PageStatus({
  status,
  children,
  loading,
  emptyTitle = '표시할 항목이 없습니다',
  emptyDescription,
  emptyAction,
  errorTitle = '요청을 처리하지 못했습니다',
  errorDescription = '잠시 후 다시 시도해 주세요.',
  errorAction,
  forbiddenTitle,
  forbiddenDescription,
  forbiddenAction,
}: PageStatusProps) {
  if (status === 'loading') {
    return (
      loading ?? (
        <div className="flex flex-col gap-3" aria-busy="true" aria-live="polite">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      )
    );
  }

  if (status === 'empty') {
    return (
      <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
    );
  }

  if (status === 'error') {
    return <ErrorState title={errorTitle} description={errorDescription} action={errorAction} />;
  }

  if (status === 'forbidden') {
    return (
      <ForbiddenState
        title={forbiddenTitle}
        description={forbiddenDescription}
        action={forbiddenAction}
      />
    );
  }

  return <>{children}</>;
}
