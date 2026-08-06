import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/*
 * DataTable — 기준 문서: 현암교회-컴포넌트.md §1 · 현암교회-디자인토큰.md §4.3
 *
 * 표 본문은 최소 14px을 유지한다 (§4.3).
 * 목록·상세·폼에는 loading / empty / error 상태가 모두 있어야 한다 (§8 체크리스트)
 * 그래서 세 상태를 옵션이 아니라 props로 받아 빠뜨릴 수 없게 했다.
 */

export type Column<T> = {
  key: string;
  header: string;
  /** 숫자 열은 오른쪽 정렬 + tabular-nums */
  numeric?: boolean;
  render: (row: T) => ReactNode;
};

export type DataTableProps<T> = {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  caption: string;
  loading?: boolean;
  error?: string | null;
  emptyMessage?: string;
  className?: string;
  /** 필터·검색 바. ListFilters를 권장한다. */
  toolbar?: ReactNode;
  /** 페이지네이션 등. Pagination을 권장한다. */
  footer?: ReactNode;
};

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  caption,
  loading = false,
  error = null,
  emptyMessage = '표시할 항목이 없습니다.',
  className,
  toolbar,
  footer,
}: DataTableProps<T>) {
  const message = error ?? (loading ? null : rows.length === 0 ? emptyMessage : null);

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {toolbar}
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="bg-muted">
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={cn(
                    'px-3 py-2.5 text-left font-semibold text-muted-foreground',
                    col.numeric && 'text-right',
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading &&
              Array.from({ length: 3 }, (_, i) => (
                <tr key={`skeleton-${i}`} className="border-t border-border">
                  {columns.map((col) => (
                    <td key={col.key} className="px-3 py-3">
                      <span className="block h-4 w-full animate-pulse rounded-xs bg-muted" />
                    </td>
                  ))}
                </tr>
              ))}

            {!loading &&
              rows.map((row) => (
                <tr key={rowKey(row)} className="border-t border-border bg-card text-card-foreground">
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn('px-3 py-3', col.numeric && 'text-right tabular-nums')}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))}

            {message && (
              <tr className="border-t border-border">
                <td colSpan={columns.length} className="px-3 py-10 text-center">
                  <p
                    className={
                      error ? 'text-base text-destructive-text' : 'text-base text-muted-foreground'
                    }
                    role={error ? 'alert' : undefined}
                  >
                    {message}
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {footer}
    </div>
  );
}
