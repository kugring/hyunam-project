import { useId, useState, type CSSProperties, type ReactNode } from 'react';
import { List, MoreHorizontal, Rows3, StickyNote } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  ColumnVisibilityMenu,
  type ColumnVisibilityOption,
} from '@/components/ui/column-visibility-menu';
import type { DataTableDensity } from '@/components/ui/data-table';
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
import { SongKeyPill } from '@/components/worship/songs/song-key-pill';
import { SongTagChip } from '@/components/worship/songs/song-tag-chip';
import { songMarkTone } from '@/features/worship/song-visual';
import type { Song, SongListStatus } from '@/lib/api/resources/songs';
import { SONG_HIDABLE_COLUMN_KEYS } from '@/features/worship/use-song-list-url-state';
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
  const listId = useId();
  const [expandedKeys, setExpandedKeys] = useState<string[]>([]);

  const visibilityOptions = canManage
    ? [...BASE_VISIBILITY_OPTIONS, ACTIONS_VISIBILITY_OPTION]
    : BASE_VISIBILITY_OPTIONS;

  const showFilterChips = confirmedQ.trim().length > 0 || tag !== null;
  const showKey = !hiddenColumnKeys.includes('default_key');
  const showLast = !hiddenColumnKeys.includes('last_scheduled_at');
  const showUse = !hiddenColumnKeys.includes('setlist_use_count');
  const showTags = !hiddenColumnKeys.includes('tags');
  const compact = density === 'compact';
  const gridTemplate = buildSongGridTemplate({
    showKey,
    showLast,
    showUse,
    showTags,
    canManage,
  });

  function toggleExpanded(id: string) {
    setExpandedKeys((prev) => (prev.includes(id) ? prev.filter((k) => k !== id) : [...prev, id]));
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-col gap-2.5 rounded-xl border border-worship-item-border bg-worship-panel p-2.5 shadow-worship-item sm:p-3">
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
              name="q"
              id="songs-table-search"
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
      </div>

      <div
        className="max-h-[min(70vh,40rem)] overflow-y-auto rounded-xl border border-worship-item-border bg-worship-surface p-1.5 sm:p-2"
        role="region"
        aria-labelledby={listId}
      >
        <h2 id={listId} className="sr-only">
          {status === 'ARCHIVED' ? '보관한 곡 목록' : '곡 목록'}
        </h2>

        {error ? (
          <p className="px-3 py-8 text-center text-sm text-destructive-text" role="alert">
            {error}
          </p>
        ) : null}

        {loading ? (
          <ul className="flex flex-col gap-1" aria-busy="true" aria-label="곡 불러오는 중">
            {Array.from({ length: 8 }, (_, i) => (
              <li
                key={i}
                className={cn(
                  'rounded-lg border border-worship-item-border worship-shimmer motion-reduce:animate-none',
                  compact ? 'h-11' : 'h-14',
                )}
              />
            ))}
          </ul>
        ) : null}

        {!loading && !error && rows.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-3 py-10">
            <p className="text-sm text-muted-foreground">{emptyMessage}</p>
            {emptyAction}
          </div>
        ) : null}

        {!loading && !error && rows.length > 0 ? (
          <div className="flex flex-col gap-1">
            {/* 헤더·행이 같은 패딩·gap·템플릿을 써야 열이 어긋나지 않는다 */}
            <div
              className={cn(
                'sticky top-0 z-10 hidden items-center gap-x-5 rounded-md border border-worship-item-border/80',
                'bg-worship-panel/95 px-2.5 py-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground backdrop-blur-sm sm:grid',
              )}
              style={{ gridTemplateColumns: gridTemplate }}
            >
              <span className="min-w-0 truncate pl-9">곡</span>
              {showKey ? <span className="min-w-0 truncate text-center">키</span> : null}
              {showLast ? <span className="min-w-0 truncate text-end">최근 편성</span> : null}
              {showUse ? (
                <span className="min-w-0 truncate text-end tabular-nums" title="활성 콘티 사용 횟수">
                  사용
                </span>
              ) : null}
              {showTags ? <span className="min-w-0 truncate pl-0.5">태그</span> : null}
              {canManage ? <span className="sr-only">작업</span> : null}
            </div>

            <ul className="flex flex-col gap-1">
              {rows.map((row, index) => {
                const mark = (row.title.trim().charAt(0) || '?').toUpperCase();
                const tone = songMarkTone(row.title);
                const note = row.note?.trim();
                const expanded = expandedKeys.includes(row.id);
                const keyValue = row.default_key?.trim();
                const tags = row.tags ?? [];

                return (
                  <li
                    key={row.id}
                    className="worship-item-enter motion-reduce:animate-none"
                    style={{ '--stagger-index': Math.min(index, 12) } as CSSProperties}
                  >
                    <article
                      className={cn(
                        'group relative overflow-hidden rounded-lg border border-worship-item-border bg-worship-item-bg',
                        'shadow-worship-item transition-[transform,box-shadow,background-color,border-color]',
                        'duration-[var(--duration-fast)] ease-[var(--ease-out)]',
                        'hover:-translate-y-px hover:border-area-worship/70 hover:bg-worship-item-hover-bg hover:shadow-worship-item-hover',
                        'active:translate-y-0 active:scale-[0.997]',
                        'focus-within:border-area-worship focus-within:ring-2 focus-within:ring-area-worship/35',
                        'px-2.5',
                        compact ? 'py-1' : 'py-1.5',
                      )}
                    >
                      <span
                        aria-hidden
                        className="absolute inset-y-1 left-0 w-1 rounded-full bg-area-worship opacity-0 transition-opacity duration-[var(--duration-fast)] ease-[var(--ease-out)] group-hover:opacity-100 group-focus-within:opacity-100"
                      />

                      <div
                        className="flex flex-col gap-1 sm:grid sm:items-center sm:gap-x-5 sm:gap-y-0"
                        style={{ gridTemplateColumns: gridTemplate }}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            aria-hidden
                            className={cn(
                              'worship-mark inline-flex size-7 shrink-0 items-center justify-center rounded-md text-xs font-bold',
                              `worship-mark-${tone}`,
                            )}
                          >
                            {mark}
                          </span>
                          <div className="min-w-0 leading-tight">
                            <p className="truncate text-sm font-semibold tracking-tight text-foreground">
                              {row.title}
                            </p>
                            <p className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
                              <span className="truncate">
                                {row.artist?.trim() || '아티스트 미입력'}
                                {status === 'ARCHIVED' && row.deleted_at
                                  ? ` · 보관 ${formatAbsoluteDate(row.deleted_at)}`
                                  : null}
                              </span>
                              {note ? (
                                <button
                                  type="button"
                                  className={cn(
                                    'inline-flex size-5 shrink-0 items-center justify-center rounded-sm',
                                    'text-area-worship-text transition-colors duration-[var(--duration-fast)]',
                                    'hover:bg-worship-item-hover-bg',
                                    'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
                                    expanded && 'bg-worship-item-hover-bg',
                                  )}
                                  aria-expanded={expanded}
                                  aria-label={expanded ? `${row.title} 메모 접기` : `${row.title} 메모 보기`}
                                  onClick={() => toggleExpanded(row.id)}
                                >
                                  <StickyNote className="size-3.5" aria-hidden />
                                </button>
                              ) : null}
                            </p>
                          </div>
                        </div>

                        {showKey ? (
                          <div className="flex justify-center">
                            {keyValue ? (
                              <SongKeyPill value={keyValue} size="sm" />
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </div>
                        ) : null}

                        {showLast ? (
                          <p
                            className={cn(
                              'text-end text-xs tabular-nums sm:text-sm',
                              row.last_scheduled_at
                                ? 'font-medium text-foreground'
                                : 'text-muted-foreground',
                            )}
                          >
                            <span className="sr-only">최근 편성 </span>
                            {row.last_scheduled_at ?? '—'}
                          </p>
                        ) : null}

                        {showUse ? (
                          <p
                            className={cn(
                              'text-end text-xs tabular-nums sm:text-sm',
                              row.setlist_use_count > 0
                                ? 'font-semibold text-foreground'
                                : 'text-muted-foreground',
                            )}
                          >
                            <span className="sr-only">사용 횟수 </span>
                            {row.setlist_use_count}
                          </p>
                        ) : null}

                        {showTags ? (
                          <div className="flex min-w-0 flex-wrap items-center gap-1">
                            {tags.length === 0 ? (
                              <span className="text-xs text-muted-foreground">—</span>
                            ) : (
                              <>
                                {tags.slice(0, compact ? 2 : 3).map((item) => (
                                  <button
                                    key={item}
                                    type="button"
                                    className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                    onClick={() => onTagChange(tag === item ? null : item)}
                                    aria-label={
                                      tag === item
                                        ? `${item} 태그 필터 해제`
                                        : `${item} 태그로 필터`
                                    }
                                  >
                                    <SongTagChip tag={item} active={tag === item} />
                                  </button>
                                ))}
                                {tags.length > (compact ? 2 : 3) ? (
                                  <Badge
                                    variant="neutral"
                                    aria-label={`태그 ${tags.length - (compact ? 2 : 3)}개 더`}
                                  >
                                    +{tags.length - (compact ? 2 : 3)}
                                  </Badge>
                                ) : null}
                              </>
                            )}
                          </div>
                        ) : null}

                        {canManage ? (
                          <div className="flex justify-end">
                            <SongRowActions
                              song={row}
                              status={status}
                              onEdit={onEdit}
                              onArchive={onArchive}
                              onRestore={onRestore}
                            />
                          </div>
                        ) : null}

                        {note && expanded ? (
                          <p className="col-span-full whitespace-pre-wrap rounded-md border border-worship-item-border bg-worship-panel px-2.5 py-1.5 text-xs text-muted-foreground sm:col-span-full">
                            {note}
                          </p>
                        ) : null}
                      </div>
                    </article>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </div>

      {hasNext ? (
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
      ) : null}
    </div>
  );
}

/** 행끼리 세로 정렬되는 열 템플릿 — 헤더·행 동일. 숨긴 열은 칸을 빼 가로를 회수한다. */
function buildSongGridTemplate(options: {
  showKey: boolean;
  showLast: boolean;
  showUse: boolean;
  showTags: boolean;
  canManage: boolean;
}): string {
  const cols = ['minmax(12rem, 1.15fr)'];
  if (options.showKey) cols.push('3.5rem');
  if (options.showLast) cols.push('6.75rem');
  /* 사용 열을 숫자·헤더가 여유 있게 앉도록 — 태그와 붙지 않게 */
  if (options.showUse) cols.push('4rem');
  if (options.showTags) cols.push('minmax(8rem, 1.1fr)');
  if (options.canManage) cols.push('2.5rem');
  return cols.join(' ');
}

function SongRowActions({
  song,
  status,
  onEdit,
  onArchive,
  onRestore,
}: {
  song: Song;
  status: SongListStatus;
  onEdit: (song: Song) => void;
  onArchive: (song: Song) => void;
  onRestore: (song: Song) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="size-8 px-0"
          aria-label={`${song.title} 작업 메뉴`}
        >
          <MoreHorizontal className="size-4" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-36">
        {status === 'ARCHIVED' ? (
          <DropdownMenuItem onSelect={() => onRestore(song)}>복원</DropdownMenuItem>
        ) : (
          <>
            <DropdownMenuItem onSelect={() => onEdit(song)}>수정</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onArchive(song)}>보관</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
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
