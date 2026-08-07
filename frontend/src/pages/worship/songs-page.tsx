import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SongFormDialog } from '@/components/worship/songs/song-form-dialog';
import { SongsTable } from '@/components/worship/songs/songs-table';
import { useSongListUrlState } from '@/features/worship/use-song-list-url-state';
import { useSongSearch } from '@/features/worship/use-song-search';
import { hasOrgManagePermission } from '@/lib/auth/org-manage';
import { ApiClientError } from '@/lib/api/envelope';
import { getAuthMe } from '@/lib/api/resources/auth';
import {
  archiveSong,
  createSong,
  listSongTags,
  patchSong,
  restoreSong,
  type CreateSongBody,
  type PatchSongBody,
  type Song,
} from '@/lib/api/resources/songs';
import { WORSHIP_CONTENT_SHELL } from '@/pages/worship/worship-layout';
import { cn } from '@/lib/utils';

type ConfirmState =
  | { kind: 'archive'; song: Song }
  | { kind: 'restore'; song: Song }
  | null;

/** 전역 곡 라이브러리 `/worship/songs`. */
export function SongsPage() {
  const {
    q,
    status,
    tag,
    hiddenColumnKeys,
    density,
    setQ,
    setStatus,
    setTag,
    setHiddenColumnKeys,
    setDensity,
  } = useSongListUrlState();

  const [searchDraft, setSearchDraft] = useState(q);
  /** IME 조합 중에는 debounce·URL 동기화를 멈춘다(상태로 두어 compositionend 때 effect가 다시 돈다). */
  const [composing, setComposing] = useState(false);
  const composingRef = useRef(false);
  /** FormDialog/ConfirmDialog는 DialogTrigger 없이 제어형이라 닫힌 뒤 포커스 복귀를 직접 한다. */
  const focusReturnRef = useRef<HTMLElement | null>(null);
  const [tagOptions, setTagOptions] = useState<string[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingSong, setEditingSong] = useState<Song | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(null);

  function rememberFocus() {
    const active = document.activeElement;
    focusReturnRef.current = active instanceof HTMLElement ? active : null;
  }

  function restoreFocus() {
    const target = focusReturnRef.current;
    focusReturnRef.current = null;
    queueMicrotask(() => target?.focus());
  }

  // limit 미지정 → 서버·fixture 기본(20). 검수용 페이지 크기를 제품 코드에 두지 않는다.
  const { items, loading, loadingMore, error, hasNext, loadMore, reload } = useSongSearch({
    q,
    status,
    tag,
  });

  // URL q가 바깥에서 바뀌면(칩 제거·뒤로가기) draft를 맞춘다.
  // compositionend 때 composing이 false로 바뀌어도 이 effect가 돌면 안 된다(조합 결과를 q로 덮어쓴다).
  useEffect(() => {
    if (composingRef.current) return;
    setSearchDraft(q);
  }, [q]);

  // debounce 300ms. 조합 중에는 확정값을 갱신하지 않는다.
  useEffect(() => {
    if (composing) return;
    const timer = window.setTimeout(() => {
      if (composingRef.current) return;
      if (searchDraft === q) return;
      setQ(searchDraft);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchDraft, q, setQ, composing]);

  const refreshTags = useCallback(async () => {
    try {
      const response = await listSongTags();
      setTagOptions(response.data);
    } catch (err) {
      toast.error(toErrorMessage(err, '태그 목록을 불러오지 못했습니다.'));
    }
  }, []);

  useEffect(() => {
    void refreshTags();
  }, [refreshTags]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await getAuthMe();
        if (cancelled) return;
        setCanManage(hasOrgManagePermission(response.data));
      } catch {
        if (!cancelled) setCanManage(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const hasFilters = q.trim().length > 0 || tag !== null;
  const emptyMessage =
    status === 'ARCHIVED'
      ? '보관한 곡이 없습니다.'
      : hasFilters
        ? '조건에 맞는 곡이 없습니다.'
        : '등록된 곡이 없습니다.';

  const countLabel = `${items.length}곡 표시${hasNext ? ' · 더 있음' : ''}`;

  async function handleFormSubmit(body: CreateSongBody | PatchSongBody) {
    try {
      if (editingSong) {
        await patchSong(editingSong.id, body);
        toast.success('곡을 수정했습니다.');
      } else {
        await createSong(body as CreateSongBody);
        toast.success('곡을 등록했습니다.');
      }
      reload();
      void refreshTags();
    } catch (err) {
      toast.error(toErrorMessage(err, '곡을 저장하지 못했습니다.'));
      throw err instanceof Error ? err : new Error(toErrorMessage(err, '곡을 저장하지 못했습니다.'));
    }
  }

  async function handleConfirm(_idempotencyKey: string) {
    if (!confirm) return;
    // Idempotency-Key는 곡 API에 전달하지 않는다.
    try {
      if (confirm.kind === 'archive') {
        await archiveSong(confirm.song.id);
        toast.success('곡을 보관했습니다.');
      } else {
        await restoreSong(confirm.song.id);
        toast.success('곡을 복원했습니다.');
      }
      reload();
      void refreshTags();
    } catch (err) {
      toast.error(toErrorMessage(err, '처리하지 못했습니다.'));
      throw err instanceof Error ? err : new Error(toErrorMessage(err, '처리하지 못했습니다.'));
    }
  }

  return (
    <div className={cn(WORSHIP_CONTENT_SHELL, 'gap-5')}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-area-worship-text">
            라이브러리
          </p>
          <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">곡 라이브러리</h1>
          <p className="mt-1 text-sm text-muted-foreground tabular-nums">{countLabel}</p>
        </div>
        {canManage ? (
          <Button
            type="button"
            size="md"
            variant="worship"
            className="shadow-raised"
            onClick={() => {
              rememberFocus();
              setEditingSong(null);
              setFormOpen(true);
            }}
          >
            곡 추가
          </Button>
        ) : null}
      </div>

      <Tabs
        value={status === 'ARCHIVED' ? 'archived' : 'active'}
        onValueChange={(value) => setStatus(value === 'archived' ? 'ARCHIVED' : 'ACTIVE')}
      >
        <TabsList
          size="sm"
          aria-label="곡 상태"
          className="rounded-xl bg-surface-sunken p-1 ring-1 ring-border/60"
        >
          <TabsTrigger size="sm" value="active">
            곡 목록
          </TabsTrigger>
          <TabsTrigger size="sm" value="archived">
            보관함
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="rounded-2xl bg-surface-raised p-3 shadow-panel ring-1 ring-border/70 sm:p-4">
      <SongsTable
        rows={items}
        loading={loading}
        error={error}
        status={status}
        searchDraft={searchDraft}
        onSearchDraftChange={(value) => {
          setSearchDraft(value);
          if (value.trim().length === 0 && q.length > 0) {
            // 칩 제거·전체 삭제는 즉시 반영한다.
            setQ('');
          }
        }}
        onCompositionStart={() => {
          composingRef.current = true;
          setComposing(true);
        }}
        onCompositionEnd={() => {
          composingRef.current = false;
          setComposing(false);
        }}
        tag={tag}
        tagOptions={tagOptions}
        onTagChange={setTag}
        hiddenColumnKeys={hiddenColumnKeys}
        onHiddenColumnKeysChange={setHiddenColumnKeys}
        density={density}
        onDensityChange={setDensity}
        canManage={canManage}
        emptyMessage={emptyMessage}
        emptyAction={
          canManage && status === 'ACTIVE' && !hasFilters ? (
            <Button
              type="button"
              size="md"
              onClick={() => {
                rememberFocus();
                setEditingSong(null);
                setFormOpen(true);
              }}
            >
              곡 등록
            </Button>
          ) : undefined
        }
        hasNext={hasNext}
        loadingMore={loadingMore}
        onLoadMore={loadMore}
        onEdit={(song) => {
          rememberFocus();
          setEditingSong(song);
          setFormOpen(true);
        }}
        onArchive={(song) => {
          rememberFocus();
          setConfirm({ kind: 'archive', song });
        }}
        onRestore={(song) => {
          rememberFocus();
          setConfirm({ kind: 'restore', song });
        }}
        confirmedQ={q}
      />
      </div>

      <SongFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) restoreFocus();
        }}
        song={editingSong}
        onSubmit={handleFormSubmit}
      />

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => {
          if (!open) {
            setConfirm(null);
            restoreFocus();
          }
        }}
        target={confirm?.song.title}
        title={confirm?.kind === 'restore' ? '곡 복원' : '곡 보관'}
        description={
          confirm?.kind === 'restore'
            ? '보관함에서 꺼내 활성 목록으로 돌립니다.'
            : '활성 목록에서 숨기고 보관함으로 옮깁니다.'
        }
        softDelete={confirm?.kind === 'archive'}
        intent={confirm?.kind === 'archive' ? 'destructive' : 'default'}
        confirmLabel={confirm?.kind === 'restore' ? '복원' : '보관'}
        onConfirm={handleConfirm}
      />
    </div>
  );
}

function toErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError) {
    if (error.status === 403) return error.message || '권한이 없습니다.';
    return error.message || fallback;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
