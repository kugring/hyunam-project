import { Fragment, useId, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/*
 * DataTable — 기준 문서: 현암교회-컴포넌트.md §1 · 현암교회-디자인토큰.md §4.3
 *
 * 표 본문은 최소 14px을 유지한다 (§4.3).
 * 목록·상세·폼에는 loading / empty / error 상태가 모두 있어야 한다 (§8 체크리스트)
 * 그래서 세 상태를 옵션이 아니라 props로 받아 빠뜨릴 수 없게 했다.
 *
 * P6-27 확장은 전부 optional이다. 이미 14개 화면이 이 컴포넌트를 쓰고 있어
 * 필수 prop을 하나라도 추가하면 전 화면을 동시에 고쳐야 한다.
 * 정렬은 넣지 않는다. 곡 목록 API에 정렬 파라미터가 없어 클라이언트 정렬은
 * 현재 페이지만 정렬하는 거짓 UI가 된다.
 *
 * appearance=items 는 <tr> 그림자가 브라우저에서 거의 먹지 않아
 * div 카드 목록으로 렌더한다 (Worship 곡 라이브러리).
 */

export type Column<T> = {
  key: string;
  header: string;
  /** 숫자 열은 오른쪽 정렬 + tabular-nums */
  numeric?: boolean;
  render: (row: T) => ReactNode;
  /** 가시성 메뉴에 표시할 이름. 없으면 header. header가 sr-only일 때 쓴다 */
  visibilityLabel?: string;
  /** true면 가시성 메뉴에서 끌 수 없다 */
  alwaysVisible?: boolean;
  /** th·td에 함께 적용할 폭 클래스 (예: 'w-10') */
  widthClassName?: string;
};

/** 행 높이 밀도. 지정하지 않으면 기존 값(td 약 44px)을 그대로 쓴다. */
export type DataTableDensity = 'compact' | 'comfortable';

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
  /** 숨길 열 key. alwaysVisible 열은 무시된다. ColumnVisibilityMenu와 짝을 이룬다. */
  hiddenColumnKeys?: readonly string[];
  density?: DataTableDensity;
  /**
   * thead를 표 스크롤 영역 상단에 고정한다.
   * 높이 제한은 호출부가 className으로 준다 (예: `className="max-h-80"`).
   * 제한이 없으면 스크롤이 생기지 않아 고정도 눈에 보이지 않는다.
   */
  stickyHeader?: boolean;
  /** 반환값이 null인 행에는 토글 버튼을 그리지 않는다(빈 확장 영역 방지) */
  renderExpanded?: (row: T) => ReactNode | null;
  /** 지정하면 controlled, 미지정이면 내부 상태로 관리한다 */
  expandedKeys?: readonly string[];
  onExpandedChange?: (keys: string[]) => void;
  /** 토글 버튼 접근 이름. 기본 '행 상세 열기' */
  expandLabel?: (row: T) => string;
  /**
   * items — Worship 곡 목록처럼 행을 떠 있는 아이템으로 보이게 한다.
   * 기본 plain은 기존 표 스타일(키오스크·관리 화면 유지).
   */
  appearance?: 'plain' | 'items';
};

/** 헤더·카드가 같은 track을 쓰도록 열 key 기준으로 폭을 고정한다. */
function itemsColumnTrack(col: Column<unknown>): string {
  switch (col.key) {
    case 'title':
      return 'minmax(14rem, 1.8fr)';
    case 'default_key':
      return '4.5rem';
    case 'last_scheduled_at':
      return 'minmax(7.5rem, 0.95fr)';
    case 'setlist_use_count':
      return '5.5rem';
    case 'tags':
      return 'minmax(8rem, 1.15fr)';
    case 'actions':
      return '3rem';
    default:
      return col.numeric ? '5.5rem' : 'minmax(5rem, 1fr)';
  }
}

function itemsGridStyle(
  columns: Column<unknown>[],
  expandable: boolean,
): CSSProperties {
  const cols = [
    ...(expandable ? ['2rem'] : []),
    ...columns.map((col) => itemsColumnTrack(col)),
  ];
  return { gridTemplateColumns: cols.join(' ') };
}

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
  hiddenColumnKeys,
  density,
  stickyHeader = false,
  renderExpanded,
  expandedKeys,
  onExpandedChange,
  expandLabel,
  appearance = 'plain',
}: DataTableProps<T>) {
  const message = error ?? (loading ? null : rows.length === 0 ? emptyMessage : null);
  const baseId = useId();
  const [internalExpanded, setInternalExpanded] = useState<string[]>([]);
  const items = appearance === 'items';

  const visibleColumns = columns.filter(
    (col) => col.alwaysVisible || !hiddenColumnKeys?.includes(col.key),
  );
  const expandable = Boolean(renderExpanded);
  const colSpan = visibleColumns.length + (expandable ? 1 : 0);

  const headClass = density === 'compact' ? 'px-3 py-2' : 'px-3 py-2.5';
  const cellClass =
    density === undefined ? 'px-3 py-3' : density === 'compact' ? 'px-3 py-2' : 'px-3 py-3.5';

  const expanded = expandedKeys ?? internalExpanded;

  function toggleExpanded(key: string) {
    const next = expanded.includes(key)
      ? expanded.filter((k) => k !== key)
      : [...expanded, key];
    if (expandedKeys === undefined) setInternalExpanded(next);
    onExpandedChange?.(next);
  }

  if (items) {
    /* 헤더·카드 공통: 동일 패딩·갭·그리드 track. 헤더만 투명 1px 보더로 카드 보더 폭을 맞춤 */
    const gridStyle = itemsGridStyle(
      visibleColumns as Column<unknown>[],
      expandable,
    );
    const itemsGridClass = 'grid w-full items-center gap-x-2 px-3 box-border';
    return (
      <div className={cn('flex flex-col gap-3', className)}>
        {toolbar}
        <div className="flex flex-col gap-2.5" role="table" aria-label={caption}>
          <div
            role="row"
            className={cn(
              itemsGridClass,
              'border border-transparent py-2 text-xs font-semibold text-muted-foreground',
              stickyHeader && 'sticky top-0 z-10 bg-surface-ground/95 backdrop-blur-sm',
            )}
            style={gridStyle}
          >
            {expandable ? (
              <div role="columnheader" className="min-w-0" aria-hidden={false}>
                {/* sr-only를 셀 자체에 두면 absolute로 그리드 track이 무너진다 */}
                <span className="sr-only">상세</span>
              </div>
            ) : null}
            {visibleColumns.map((col) => (
              <div
                key={col.key}
                role="columnheader"
                className={cn('min-w-0', col.numeric && 'text-right')}
              >
                {col.header}
              </div>
            ))}
          </div>

          {loading
            ? Array.from({ length: 4 }, (_, i) => (
                <div
                  key={`skeleton-${i}`}
                  className={cn(
                    'worship-item animate-shimmer rounded-xl py-3.5',
                    itemsGridClass,
                  )}
                  style={{
                    ...gridStyle,
                    animationDelay: `${i * 80}ms`,
                    backgroundImage:
                      'linear-gradient(90deg, var(--surface-item) 0%, var(--area-worship-chip) 45%, var(--surface-item) 100%)',
                    backgroundSize: '200% 100%',
                  }}
                  aria-hidden
                >
                  {expandable ? <span /> : null}
                  {visibleColumns.map((col) => (
                    <span key={col.key} className="block h-4 rounded-xs bg-muted/80" />
                  ))}
                </div>
              ))
            : null}

          {!loading &&
            rows.map((row, rowIndex) => {
              const key = rowKey(row);
              const detail = renderExpanded ? renderExpanded(row) : null;
              const open = detail !== null && expanded.includes(key);
              const detailId = `${baseId}-detail-${key}`;

              return (
                <Fragment key={key}>
                  <div
                    role="row"
                    className={cn(
                      'worship-item worship-item-interactive animate-stagger-in rounded-xl py-3',
                      itemsGridClass,
                    )}
                    style={{
                      ...gridStyle,
                      animationDelay: `${Math.min(rowIndex, 12) * 45}ms`,
                    }}
                  >
                    {expandable ? (
                      <div role="cell" className="flex justify-center">
                        {detail !== null ? (
                          <button
                            type="button"
                            aria-label={expandLabel ? expandLabel(row) : '행 상세 열기'}
                            aria-expanded={open}
                            aria-controls={detailId}
                            className="flex size-6 items-center justify-center rounded-xs text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                            onClick={() => toggleExpanded(key)}
                          >
                            <ChevronRight
                              className={cn(
                                'size-4 transition-transform duration-[var(--duration-fast)] ease-[var(--ease-out)]',
                                open && 'rotate-90',
                              )}
                            />
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                    {visibleColumns.map((col) => (
                      <div
                        key={col.key}
                        role="cell"
                        className={cn(
                          'min-w-0 text-sm',
                          col.numeric && 'text-right tabular-nums',
                        )}
                      >
                        {col.render(row)}
                      </div>
                    ))}
                  </div>
                  {open ? (
                    <div
                      id={detailId}
                      role="row"
                      className="rounded-xl bg-surface-sunken px-4 py-3 text-sm text-muted-foreground ring-1 ring-border/50"
                    >
                      <div role="cell">{detail}</div>
                    </div>
                  ) : null}
                </Fragment>
              );
            })}

          {message ? (
            <div
              className="rounded-xl bg-surface-item px-3 py-10 text-center shadow-item ring-1 ring-border/60"
              role="status"
            >
              <p
                className={
                  error ? 'text-base text-destructive-text' : 'text-base text-muted-foreground'
                }
                role={error ? 'alert' : undefined}
              >
                {message}
              </p>
            </div>
          ) : null}
        </div>
        {footer}
      </div>
    );
  }

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {toolbar}
      <div
        className={cn(
          'overflow-x-auto rounded-lg border border-border',
          stickyHeader && 'min-h-0 overflow-y-auto',
        )}
      >
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className={cn(stickyHeader && 'sticky top-0 z-10 bg-muted')}>
            <tr className="bg-muted">
              {expandable && (
                <th scope="col" className={cn(headClass, 'w-10')}>
                  <span className="sr-only">행 상세</span>
                </th>
              )}
              {visibleColumns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={cn(
                    headClass,
                    'text-left font-semibold text-muted-foreground',
                    col.numeric && 'text-right',
                    col.widthClassName,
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
                  {expandable && <td className={cn(cellClass, 'w-10')} />}
                  {visibleColumns.map((col) => (
                    <td key={col.key} className={cn(cellClass, col.widthClassName)}>
                      <span className="block h-4 w-full animate-pulse rounded-xs bg-muted" />
                    </td>
                  ))}
                </tr>
              ))}

            {!loading &&
              rows.map((row) => {
                const key = rowKey(row);
                const detail = renderExpanded ? renderExpanded(row) : null;
                const open = detail !== null && expanded.includes(key);
                const detailId = `${baseId}-detail-${key}`;

                return (
                  <Fragment key={key}>
                    <tr className="border-t border-border bg-card text-card-foreground">
                      {expandable && (
                        <td className={cn(cellClass, 'w-10 align-top')}>
                          {detail !== null && (
                            <button
                              type="button"
                              aria-label={expandLabel ? expandLabel(row) : '행 상세 열기'}
                              aria-expanded={open}
                              aria-controls={detailId}
                              className="flex size-6 items-center justify-center rounded-xs text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                              onClick={() => toggleExpanded(key)}
                            >
                              <ChevronRight
                                className={cn(
                                  'size-4 transition-transform duration-[var(--duration-fast)] ease-[var(--ease-out)]',
                                  open && 'rotate-90',
                                )}
                              />
                            </button>
                          )}
                        </td>
                      )}
                      {visibleColumns.map((col) => (
                        <td
                          key={col.key}
                          className={cn(
                            cellClass,
                            col.numeric && 'text-right tabular-nums',
                            col.widthClassName,
                          )}
                        >
                          {col.render(row)}
                        </td>
                      ))}
                    </tr>
                    {open && (
                      <tr id={detailId} className="border-t border-border bg-muted">
                        <td colSpan={colSpan} className={cn(cellClass, 'text-muted-foreground')}>
                          {detail}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}

            {message && (
              <tr className="border-t border-border">
                <td colSpan={colSpan} className="px-3 py-10 text-center">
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
