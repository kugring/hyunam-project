import type { ReactNode } from 'react';
import { List, MoreHorizontal, Rows3 } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EntityMark } from '@/components/worship/entity-mark';
import {
  ColumnVisibilityMenu,
  type ColumnVisibilityOption,
} from '@/components/ui/column-visibility-menu';
import { DataTable, type Column, type DataTableDensity } from '@/components/ui/data-table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { FilterChip } from '@/components/ui/filter-chip';
import { Input } from '@/components/ui/input';
import { ListFilterField, ListFilters } from '@/components/ui/list-filters';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { Song, SongListStatus } from '@/lib/api/resources/songs';
import { SONG_HIDABLE_COLUMN_KEYS } from '@/features/worship/use-song-list-url-state';
import { tagToneClass } from '@/features/worship/tag-tone';
import { cn } from '@/lib/utils';

const ALL_TAGS_VALUE = '__all__';

const BASE_VISIBILITY_OPTIONS: ColumnVisibilityOption[] = [
  { key: 'title', label: '제목', locked: true },
  { key: 'default_key', label: '키' },
  { key: 'last_scheduled_at', label: '최근 편성' },
  { key: 'setlist_use_count', label: '사용' },
  { key: 'tags', label: '태그' },
];

const ACTIONS_VISIBILITY_OPTION: ColumnVisibilityOption = {
  key: 'actions',
  label: '작업',
  locked: true,
};

export type SongsTableProps = {
  rows: Song[];
  loading: boolean;
  error: string | null;
  status: SongListStatus;
  searchDraft: string;
  onSearchDraftChange: (value: string) => void;
  onCompositionStart: () => void;
  onCompositionEnd: () => void;
  tag: string | null;
  tagOptions: string[];
  onTagChange: (tag: string | null) => void;
  hiddenColumnKeys: readonly string[];
  onHiddenColumnKeysChange: (keys: string[]) => void;
  density: DataTableDensity;
  onDensityChange: (density: DataTableDensity) => void;
  canManage: boolean;
  emptyMessage: string;
  emptyAction?: ReactNode;
  hasNext: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  onEdit: (song: Song) => void;
  onArchive: (song: Song) => void;
  onRestore: (song: Song) => void;
  /** 확정 검색어(칩·빈 상태 판별용) */
  confirmedQ: string;
};

export function SongsTable({
  rows,
  loading,
  error,
  status,
  searchDraft,
  onSearchDraftChange,
  onCompositionStart,
  onCompositionEnd,
  tag,
  tagOptions,
  onTagChange,
  hiddenColumnKeys,
  onHiddenColumnKeysChange,
  density,
  onDensityChange,
  canManage,
  emptyMessage,
  emptyAction,
  hasNext,
  loadingMore,
  onLoadMore,
  onEdit,
  onArchive,
  onRestore,
  confirmedQ,
}: SongsTableProps) {
  const columns = buildColumns({
    status,
    canManage,
    onTagChange,
    currentTag: tag,
    onEdit,
    onArchive,
    onRestore,
  });

  const visibilityOptions = canManage
    ? [...BASE_VISIBILITY_OPTIONS, ACTIONS_VISIBILITY_OPTION]
    : BASE_VISIBILITY_OPTIONS;

  const showFilterChips = confirmedQ.trim().length > 0 || tag !== null;

  return (
    <DataTable
      caption={status === 'ARCHIVED' ? '보관한 곡 목록' : '곡 목록'}
      appearance="items"
      density={density}
      columns={columns}
      rows={rows}
      rowKey={(row) => row.id}
      loading={loading}
      error={error}
      emptyMessage={emptyMessage}
      hiddenColumnKeys={hiddenColumnKeys}
      expandLabel={(row) => `${row.title} 메모 열기`}
      renderExpanded={(row) => {
        const note = row.note?.trim();
        if (!note) return null;
        return <p className="whitespace-pre-wrap text-sm text-muted-foreground">{note}</p>;
      }}
      toolbar={
        <div className="flex flex-col gap-3">
          <ListFilters
            label="곡 필터"
            actions={
              <>
                <ColumnVisibilityMenu
                  options={visibilityOptions}
                  hiddenKeys={hiddenColumnKeys}
                  onChange={onHiddenColumnKeysChange}
                />
                <button
                  type="button"
                  aria-label={density === 'compact' ? '넓은 행 간격으로 전환' : '좁은 행 간격으로 전환'}
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)] hover:bg-muted hover:text-foreground active:bg-muted/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  onClick={() => onDensityChange(density === 'compact' ? 'comfortable' : 'compact')}
                >
                  {density === 'compact' ? (
                    <Rows3 className="size-5" aria-hidden />
                  ) : (
                    <List className="size-5" aria-hidden />
                  )}
                </button>
              </>
            }
          >
            <ListFilterField label="검색" className="min-w-[14rem] flex-1">
              <Input
                value={searchDraft}
                placeholder="제목·아티스트"
                aria-label="곡 검색"
                onChange={(e) => onSearchDraftChange(e.target.value)}
                onCompositionStart={onCompositionStart}
                onCompositionEnd={onCompositionEnd}
              />
            </ListFilterField>
            <ListFilterField label="태그" className="min-w-[10rem]">
              <Select
                value={tag ?? ALL_TAGS_VALUE}
                onValueChange={(value) => onTagChange(value === ALL_TAGS_VALUE ? null : value)}
              >
                <SelectTrigger aria-label="태그 필터">
                  <SelectValue placeholder="모든 태그" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_TAGS_VALUE}>모든 태그</SelectItem>
                  {tagOptions.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </ListFilterField>
          </ListFilters>

          {showFilterChips ? (
            <div className="flex flex-wrap items-center gap-2">
              {confirmedQ.trim().length > 0 ? (
                <FilterChip
                  label="검색"
                  value={confirmedQ.trim()}
                  onRemove={() => onSearchDraftChange('')}
                  removeLabel="검색 조건 제거"
                />
              ) : null}
              {tag ? (
                <FilterChip
                  label="태그"
                  value={tag}
                  onRemove={() => onTagChange(null)}
                  removeLabel="태그 조건 제거"
                />
              ) : null}
              {hiddenColumnKeys
                .filter((key) => (SONG_HIDABLE_COLUMN_KEYS as readonly string[]).includes(key))
                .map((key) => {
                  const label = visibilityOptions.find((o) => o.key === key)?.label ?? key;
                  return (
                    <FilterChip
                      key={key}
                      label="숨긴 열"
                      value={label}
                      removeLabel={`${label} 열 다시 표시`}
                      onRemove={() =>
                        onHiddenColumnKeysChange(hiddenColumnKeys.filter((item) => item !== key))
                      }
                    />
                  );
                })}
            </div>
          ) : hiddenColumnKeys.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {hiddenColumnKeys.map((key) => {
                const label = visibilityOptions.find((o) => o.key === key)?.label ?? key;
                return (
                  <FilterChip
                    key={key}
                    label="숨긴 열"
                    value={label}
                    removeLabel={`${label} 열 다시 표시`}
                    onRemove={() =>
                      onHiddenColumnKeysChange(hiddenColumnKeys.filter((item) => item !== key))
                    }
                  />
                );
              })}
            </div>
          ) : null}

          {!loading && !error && rows.length === 0 && emptyAction ? (
            <div className="flex justify-center">{emptyAction}</div>
          ) : null}
        </div>
      }
      footer={
        hasNext ? (
          <div className="flex justify-center">
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={loadingMore}
              onClick={onLoadMore}
            >
              {loadingMore ? '불러오는 중…' : '더 보기'}
            </Button>
          </div>
        ) : null
      }
    />
  );
}

function buildColumns(options: {
  status: SongListStatus;
  canManage: boolean;
  currentTag: string | null;
  onTagChange: (tag: string | null) => void;
  onEdit: (song: Song) => void;
  onArchive: (song: Song) => void;
  onRestore: (song: Song) => void;
}): Column<Song>[] {
  const { status, canManage, currentTag, onTagChange, onEdit, onArchive, onRestore } = options;

  const columns: Column<Song>[] = [
    {
      key: 'title',
      header: '제목',
      alwaysVisible: true,
      widthClassName: 'min-w-[14rem]',
      render: (row) => (
        <div className="flex min-w-0 items-center gap-3">
          <EntityMark label={row.title} className="size-9 rounded-xl" />
          <div className="min-w-0">
            <p className="truncate font-semibold tracking-tight">{row.title}</p>
            <p className="truncate text-xs text-muted-foreground">{row.artist?.trim() || '—'}</p>
            {status === 'ARCHIVED' && row.deleted_at ? (
              <p className="mt-0.5 text-xs text-muted-foreground">
                보관 {formatAbsoluteDate(row.deleted_at)}
              </p>
            ) : null}
          </div>
        </div>
      ),
    },
    {
      key: 'default_key',
      header: '키',
      widthClassName: 'w-24',
      render: (row) => {
        const key = row.default_key?.trim();
        if (!key) return <span className="text-muted-foreground">—</span>;
        return (
          <span
            className={cn(
              'worship-key-pill inline-flex min-w-[2.25rem] items-center justify-center rounded-md',
              'px-2 py-0.5 text-sm font-semibold tabular-nums',
            )}
          >
            {key}
          </span>
        );
      },
    },
    {
      key: 'last_scheduled_at',
      header: '최근 편성',
      widthClassName: 'w-36',
      render: (row) =>
        row.last_scheduled_at ? (
          <span className="flex flex-col leading-tight">
            <span className="font-medium tabular-nums text-foreground">
              {row.last_scheduled_at}
            </span>
            <span className="text-xs text-muted-foreground">마지막 편성일</span>
          </span>
        ) : (
          <span className="text-muted-foreground">미편성</span>
        ),
    },
    {
      key: 'setlist_use_count',
      header: '사용',
      numeric: true,
      widthClassName: 'w-24',
      render: (row) =>
        row.setlist_use_count === 0 ? (
          <span className="text-muted-foreground">미사용</span>
        ) : (
          <span className="flex flex-col items-end leading-tight">
            <span className="text-base font-semibold tabular-nums text-foreground">
              {row.setlist_use_count}
              <span className="ml-0.5 text-xs font-medium text-muted-foreground">회</span>
            </span>
            <span className="text-xs text-muted-foreground">콘티 사용</span>
          </span>
        ),
    },
    {
      key: 'tags',
      header: '태그',
      widthClassName: 'min-w-[12rem]',
      render: (row) => {
        const tags = row.tags ?? [];
        if (tags.length === 0) return <span className="text-muted-foreground">—</span>;
        const visible = tags.slice(0, 4);
        const rest = tags.length - visible.length;
        return (
          <div className="flex flex-wrap gap-1">
            {visible.map((item) => (
              <button
                key={item}
                type="button"
                className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                onClick={() => onTagChange(currentTag === item ? null : item)}
                aria-label={
                  currentTag === item ? `${item} 태그 필터 해제` : `${item} 태그로 필터`
                }
              >
                <Badge
                  variant={currentTag === item ? 'worship' : 'neutral'}
                  className={currentTag === item ? undefined : tagToneClass(item)}
                >
                  {item}
                </Badge>
              </button>
            ))}
            {rest > 0 ? (
              <Badge variant="neutral" aria-label={`태그 ${rest}개 더`}>
                +{rest}
              </Badge>
            ) : null}
          </div>
        );
      },
    },
  ];

  if (canManage) {
    columns.push({
      key: 'actions',
      header: '작업',
      alwaysVisible: true,
      widthClassName: 'w-14',
      render: (row) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="size-9 px-0"
              aria-label={`${row.title} 작업 메뉴`}
            >
              <MoreHorizontal className="size-5" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {status === 'ARCHIVED' ? (
              <DropdownMenuItem onSelect={() => onRestore(row)}>복원</DropdownMenuItem>
            ) : (
              <>
                <DropdownMenuItem onSelect={() => onEdit(row)}>수정</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onArchive(row)}>보관</DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    });
  } else {
    // alwaysVisible actions 열은 권한 없을 때 숨긴다(설계: 행 액션 숨김).
    // DataTable alwaysVisible은 가시성 메뉴용이라, 권한 없을 때는 컬럼 자체를 넣지 않는다.
  }

  return columns;
}

/** ISO 또는 YYYY-MM-DD → 절대일 YYYY-MM-DD */
function formatAbsoluteDate(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 10);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
