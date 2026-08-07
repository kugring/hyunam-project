import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { SaveState } from '@/components/ui/save-indicator';
import { hasOrgManagePermission } from '@/lib/auth/org-manage';
import { ApiClientError } from '@/lib/api/envelope';
import { getAuthMe } from '@/lib/api/resources/auth';
import {
  addPraiseSetlistItem,
  archivePraiseSetlistItem,
  getPraiseSetlist,
  patchPraiseSetlist,
  patchPraiseSetlistItem,
  reorderPraiseSetlistItems,
  restorePraiseSetlistItem,
  type CreatePraiseSetlistItemBody,
  type PatchPraiseSetlistBody,
  type PatchPraiseSetlistItemBody,
  type PraiseSetlist,
  type PraiseSetlistItem,
} from '@/lib/api/resources/praise-setlists';
import {
  addChoirSetlistPiece,
  archiveChoirSetlistPiece,
  getChoirSetlist,
  patchChoirSetlist,
  patchChoirSetlistPiece,
  reorderChoirSetlistPieces,
  restoreChoirSetlistPiece,
  type ChoirSetlist,
  type ChoirSetlistPiece,
  type CreateChoirSetlistPieceBody,
  type PatchChoirSetlistBody,
  type PatchChoirSetlistPieceBody,
} from '@/lib/api/resources/choir-setlists';
import { getSong, type Song } from '@/lib/api/resources/songs';

export type SetlistWorkspaceKind = 'praise' | 'choir';

export type WorkspaceListItem = {
  id: string;
  sortOrder: number;
  title: string;
  keyLabel: string | null;
  durationSeconds: number | null;
  /** PraiseSetlistItemDto.tempo_note · Choir는 null */
  tempoNote: string | null;
  /** PraiseSetlistItemDto.repeat_note · Choir는 piece.note */
  repeatNote: string | null;
  /** Praise만 — 중복 곡 안내용 Song.id. Choir는 null */
  songId: string | null;
};

export type InsertFromLibraryInput = {
  songId: string;
  title: string;
  defaultKey: string | null;
  index: number;
};

function toErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError) {
    if (error.status === 403) return error.message || '권한이 없습니다.';
    if (error.status === 409) return error.message || '다른 사용자가 먼저 변경했습니다.';
    return error.message || fallback;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

function isConflict(error: unknown): boolean {
  return error instanceof ApiClientError && (error.status === 409 || error.code === 'WORSHIP_CONFLICT');
}

async function loadSongTitles(songIds: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(songIds)];
  const map = new Map<string, string>();
  await Promise.all(
    unique.map(async (id) => {
      try {
        const res = await getSong(id);
        map.set(id, res.data.title);
      } catch {
        map.set(id, `곡 #${id}`);
      }
    }),
  );
  return map;
}

function praiseRows(items: PraiseSetlistItem[], titles: Map<string, string>): WorkspaceListItem[] {
  return items
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((item) => ({
      id: item.id,
      sortOrder: item.sort_order,
      title: titles.get(item.song_id) ?? `곡 #${item.song_id}`,
      keyLabel: item.performance_key,
      durationSeconds: item.duration_seconds,
      tempoNote: item.tempo_note,
      repeatNote: item.repeat_note,
      songId: item.song_id,
    }));
}

function choirRows(pieces: ChoirSetlistPiece[]): WorkspaceListItem[] {
  return pieces
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((piece) => ({
      id: piece.id,
      sortOrder: piece.sort_order,
      title: piece.title,
      keyLabel: null,
      durationSeconds: piece.duration_seconds,
      tempoNote: null,
      repeatNote: piece.note,
      songId: null,
    }));
}

export type UseSetlistWorkspaceOptions = {
  kind: SetlistWorkspaceKind;
  setlistId: string | undefined;
  orgId: string | undefined;
};

export function useSetlistWorkspace({ kind, setlistId, orgId }: UseSetlistWorkspaceOptions) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [praise, setPraise] = useState<PraiseSetlist | null>(null);
  const [choir, setChoir] = useState<ChoirSetlist | null>(null);
  const [songTitles, setSongTitles] = useState<Map<string, string>>(new Map());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>({ kind: 'idle' });
  const [reorderAnnouncement, setReorderAnnouncement] = useState('');
  const [flashId, setFlashId] = useState<string | null>(null);
  const savedTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const loadSeq = useRef(0);
  const mutateChainRef = useRef<Promise<void>>(Promise.resolve());
  const mutateLockedRef = useRef(false);

  const markSaved = useCallback(() => {
    if (savedTimerRef.current != null) window.clearTimeout(savedTimerRef.current);
    setSaveState({ kind: 'saved', at: new Date() });
    savedTimerRef.current = window.setTimeout(() => {
      setSaveState({ kind: 'idle' });
      savedTimerRef.current = null;
    }, 2000);
  }, []);

  const markError = useCallback((message: string, onRetry?: () => void) => {
    setSaveState({ kind: 'error', message, onRetry });
  }, []);

  const flashRow = useCallback((id: string) => {
    if (flashTimerRef.current != null) window.clearTimeout(flashTimerRef.current);
    setFlashId(id);
    flashTimerRef.current = window.setTimeout(() => {
      setFlashId(null);
      flashTimerRef.current = null;
    }, 320);
  }, []);

  const runExclusive = useCallback(async (task: () => Promise<void>) => {
    const previous = mutateChainRef.current;
    let release!: () => void;
    mutateChainRef.current = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous.catch(() => undefined);
    if (mutateLockedRef.current) {
      // 직전 작업이 아직 표시상 잠금이면 대기 체인만으로 충분
    }
    mutateLockedRef.current = true;
    try {
      await task();
    } finally {
      mutateLockedRef.current = false;
      release();
    }
  }, []);

  const reload = useCallback(async () => {
    if (!setlistId) return;
    const seq = ++loadSeq.current;
    setLoading(true);
    setError(null);
    try {
      if (kind === 'praise') {
        const res = await getPraiseSetlist(setlistId);
        if (seq !== loadSeq.current) return;
        if (orgId && res.data.praise_id !== orgId) {
          setError('이 팀의 콘티가 아닙니다.');
          setPraise(null);
          return;
        }
        const items = res.data.items ?? [];
        const titles = await loadSongTitles(items.map((item) => item.song_id));
        if (seq !== loadSeq.current) return;
        setPraise(res.data);
        setChoir(null);
        setSongTitles(titles);
        setSelectedId((prev) => {
          if (prev && items.some((item) => item.id === prev)) return prev;
          return items[0]?.id ?? null;
        });
      } else {
        const res = await getChoirSetlist(setlistId);
        if (seq !== loadSeq.current) return;
        if (orgId && res.data.choir_id !== orgId) {
          setError('이 팀의 콘티가 아닙니다.');
          setChoir(null);
          return;
        }
        const pieces = res.data.pieces ?? [];
        setChoir(res.data);
        setPraise(null);
        setSongTitles(new Map());
        setSelectedId((prev) => {
          if (prev && pieces.some((piece) => piece.id === prev)) return prev;
          return pieces[0]?.id ?? null;
        });
      }
    } catch (err) {
      if (seq !== loadSeq.current) return;
      setError(toErrorMessage(err, '콘티를 불러오지 못했습니다.'));
      setPraise(null);
      setChoir(null);
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [kind, orgId, setlistId]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        // DEV 전용: ?readonly=1 로 읽기 전용 UI 검수
        if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('readonly')) {
          if (!cancelled) setCanManage(false);
          return;
        }
        const me = await getAuthMe();
        if (!cancelled) setCanManage(hasOrgManagePermission(me.data));
      } catch {
        if (!cancelled) setCanManage(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    void reload();
    return () => {
      loadSeq.current += 1;
      if (savedTimerRef.current != null) window.clearTimeout(savedTimerRef.current);
    };
  }, [reload]);

  const title = praise?.title ?? choir?.title ?? '';
  const serviceDate = praise?.service_date ?? choir?.service_date ?? '';
  const totalDuration = praise?.total_duration_seconds ?? choir?.total_duration_seconds;
  const unknownCount = praise?.duration_unknown_count ?? choir?.duration_unknown_count;
  const rows: WorkspaceListItem[] =
    kind === 'praise'
      ? praiseRows(praise?.items ?? [], songTitles)
      : choirRows(choir?.pieces ?? []);

  const selectedPraiseItem =
    kind === 'praise' ? (praise?.items ?? []).find((item) => item.id === selectedId) ?? null : null;
  const selectedChoirPiece =
    kind === 'choir' ? (choir?.pieces ?? []).find((piece) => piece.id === selectedId) ?? null : null;

  const applyPraise = useCallback(
    (next: PraiseSetlist, titles?: Map<string, string>) => {
      setPraise(next);
      if (titles) setSongTitles(titles);
    },
    [],
  );

  const applyChoir = useCallback((next: ChoirSetlist) => {
    setChoir(next);
  }, []);

  const saveMeta = useCallback(
    async (body: PatchPraiseSetlistBody | PatchChoirSetlistBody) => {
      if (!setlistId || !canManage) return;
      setSaveState({ kind: 'saving' });
      try {
        if (kind === 'praise') {
          const res = await patchPraiseSetlist(setlistId, body as PatchPraiseSetlistBody);
          const items = res.data.items ?? praise?.items ?? [];
          const titles = await loadSongTitles(items.map((item) => item.song_id));
          applyPraise({ ...res.data, items }, titles);
        } else {
          const res = await patchChoirSetlist(setlistId, body as PatchChoirSetlistBody);
          applyChoir({ ...res.data, pieces: res.data.pieces ?? choir?.pieces ?? [] });
        }
        markSaved();
      } catch (err) {
        const message = toErrorMessage(err, '메타 정보를 저장하지 못했습니다.');
        markError(message, () => {
          void saveMeta(body);
        });
        toast.error(message);
        throw err;
      }
    },
    [applyChoir, applyPraise, canManage, choir?.pieces, kind, markError, markSaved, praise?.items, setlistId],
  );

  const applyOptimisticOrder = useCallback(
    (orderedIds: string[]) => {
      if (kind === 'praise' && praise) {
        const byId = new Map((praise.items ?? []).map((item) => [item.id, item]));
        const nextItems = orderedIds.map((id, i) => ({
          ...byId.get(id)!,
          sort_order: i + 1,
        }));
        setPraise({ ...praise, items: nextItems });
      } else if (kind === 'choir' && choir) {
        const byId = new Map((choir.pieces ?? []).map((piece) => [piece.id, piece]));
        const nextPieces = orderedIds.map((id, i) => ({
          ...byId.get(id)!,
          sort_order: i + 1,
        }));
        setChoir({ ...choir, pieces: nextPieces });
      }
    },
    [choir, kind, praise],
  );

  const persistReorder = useCallback(
    async (orderedIds: string[], options?: { announceIndex?: number; flashItemId?: string }) => {
      if (!setlistId || !canManage) return;
      const snapshotPraise = praise;
      const snapshotChoir = choir;
      applyOptimisticOrder(orderedIds);
      if (options?.announceIndex != null) {
        setReorderAnnouncement(`${options.announceIndex + 1}번째 위치로 이동했습니다.`);
      }
      if (options?.flashItemId) flashRow(options.flashItemId);
      setSaveState({ kind: 'saving' });

      await runExclusive(async () => {
        try {
          const idempotencyKey = crypto.randomUUID();
          if (kind === 'praise') {
            const res = await reorderPraiseSetlistItems(
              setlistId,
              {
                ordered_ids: orderedIds,
                expected_item_count: orderedIds.length,
              },
              { idempotencyKey },
            );
            const items = res.data.items ?? [];
            const titles = await loadSongTitles(items.map((item) => item.song_id));
            applyPraise(res.data, titles);
          } else {
            const res = await reorderChoirSetlistPieces(
              setlistId,
              {
                ordered_ids: orderedIds,
                expected_item_count: orderedIds.length,
              },
              { idempotencyKey },
            );
            applyChoir(res.data);
          }
          markSaved();
        } catch (err) {
          if (snapshotPraise) setPraise(snapshotPraise);
          if (snapshotChoir) setChoir(snapshotChoir);
          if (isConflict(err)) {
            const message =
              '다른 사람이 콘티를 먼저 바꿨습니다. 최신 목록을 다시 불러왔습니다.';
            toast.error(message);
            markError(message, () => {
              void reload();
            });
            await reload();
            return;
          }
          const message = toErrorMessage(err, '순서를 바꾸지 못했습니다.');
          markError(message, () => {
            void persistReorder(orderedIds, options);
          });
          toast.error(message);
        }
      });
    },
    [
      applyChoir,
      applyOptimisticOrder,
      applyPraise,
      canManage,
      choir,
      flashRow,
      kind,
      markError,
      markSaved,
      praise,
      reload,
      runExclusive,
      setlistId,
    ],
  );

  const reorderItems = useCallback(
    async (
      orderedIds: string[],
      context?: { itemId: string; fromIndex: number; toIndex: number },
    ) => {
      if (!canManage) return;
      const current = rows.map((row) => row.id);
      if (
        orderedIds.length !== current.length ||
        orderedIds.every((id, i) => id === current[i])
      ) {
        return;
      }
      const movedId =
        context?.itemId ?? orderedIds.find((id, i) => id !== current[i]) ?? orderedIds[0];
      const announceIndex =
        context?.toIndex ?? (movedId ? orderedIds.indexOf(movedId) : 0);
      await persistReorder(orderedIds, {
        announceIndex,
        flashItemId: movedId,
      });
    },
    [canManage, persistReorder, rows],
  );

  const moveItem = useCallback(
    async (itemId: string, direction: -1 | 1) => {
      if (!canManage) return;
      const currentIds = rows.map((row) => row.id);
      const index = currentIds.indexOf(itemId);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= currentIds.length) return;
      const orderedIds = currentIds.slice();
      const [removed] = orderedIds.splice(index, 1);
      orderedIds.splice(target, 0, removed!);
      await persistReorder(orderedIds, { announceIndex: target, flashItemId: itemId });
    },
    [canManage, persistReorder, rows],
  );

  const saveItem = useCallback(
    async (itemId: string, body: PatchPraiseSetlistItemBody | PatchChoirSetlistPieceBody) => {
      if (!canManage) return;
      setSaveState({ kind: 'saving' });
      try {
        if (kind === 'praise') {
          const res = await patchPraiseSetlistItem(itemId, body as PatchPraiseSetlistItemBody);
          if (praise) {
            const nextItems = (praise.items ?? []).map((item) =>
              item.id === itemId ? res.data : item,
            );
            const titles = await loadSongTitles(nextItems.map((item) => item.song_id));
            await reload();
            setSongTitles(titles);
          }
        } else {
          await patchChoirSetlistPiece(itemId, body as PatchChoirSetlistPieceBody);
          await reload();
        }
        markSaved();
      } catch (err) {
        const message = toErrorMessage(err, '항목을 저장하지 못했습니다.');
        markError(message, () => {
          void saveItem(itemId, body);
        });
        toast.error(message);
        throw err;
      }
    },
    [canManage, kind, markError, markSaved, praise, reload],
  );

  const undoRemove = useCallback(
    async (itemId: string) => {
      setSaveState({ kind: 'saving' });
      try {
        if (kind === 'praise') await restorePraiseSetlistItem(itemId);
        else await restoreChoirSetlistPiece(itemId);
        await reload();
        setSelectedId(itemId);
        flashRow(itemId);
        markSaved();
        toast.success('목록에 다시 넣었습니다.');
      } catch (err) {
        const message = toErrorMessage(err, '되돌리지 못했습니다.');
        markError(message);
        toast.error(message);
      }
    },
    [flashRow, kind, markError, markSaved, reload],
  );

  const removeItem = useCallback(
    async (itemId: string) => {
      if (!canManage) return;
      const title = rows.find((row) => row.id === itemId)?.title ?? '항목';
      setSaveState({ kind: 'saving' });
      await runExclusive(async () => {
        try {
          if (kind === 'praise') await archivePraiseSetlistItem(itemId);
          else await archiveChoirSetlistPiece(itemId);
          await reload();
          markSaved();
          setReorderAnnouncement(`${title}을 콘티에서 뺐습니다.`);
          toast.success(`${title}을 목록에서 뺐습니다.`, {
            action: {
              label: '되돌리기',
              onClick: () => {
                void undoRemove(itemId);
              },
            },
          });
        } catch (err) {
          const message = toErrorMessage(err, '항목을 삭제하지 못했습니다.');
          markError(message);
          toast.error(message);
          throw err;
        }
      });
    },
    [canManage, kind, markError, markSaved, reload, rows, runExclusive, undoRemove],
  );

  const addItem = useCallback(
    async (body: CreatePraiseSetlistItemBody | CreateChoirSetlistPieceBody) => {
      if (!setlistId || !canManage) return;
      setSaveState({ kind: 'saving' });
      try {
        if (kind === 'praise') {
          const created = await addPraiseSetlistItem(setlistId, body as CreatePraiseSetlistItemBody);
          await reload();
          setSelectedId(created.data.id);
          flashRow(created.data.id);
        } else {
          const created = await addChoirSetlistPiece(setlistId, body as CreateChoirSetlistPieceBody);
          await reload();
          setSelectedId(created.data.id);
          flashRow(created.data.id);
        }
        markSaved();
        toast.success('항목을 추가했습니다.');
      } catch (err) {
        const message = toErrorMessage(err, '항목을 추가하지 못했습니다.');
        markError(message);
        toast.error(message);
        throw err;
      }
    },
    [canManage, flashRow, kind, markError, markSaved, reload, setlistId],
  );

  /**
   * 라이브러리 → 콘티 삽입.
   * sort_order 유일 제약 때문에 끝에 추가한 뒤 배치 재정렬로 원하는 칸에 넣는다.
   * 같은 song_id 중복은 API가 허용하므로 막지 않는다(키·메모가 다른 재등장 허용).
   */
  const insertFromLibrary = useCallback(
    async (input: InsertFromLibraryInput) => {
      if (!setlistId || !canManage || kind !== 'praise') return;
      const duplicateCount = rows.filter((row) => row.songId === input.songId).length;
      const index = Math.max(0, Math.min(input.index, rows.length));
      setSaveState({ kind: 'saving' });

      await runExclusive(async () => {
        try {
          const created = await addPraiseSetlistItem(setlistId, {
            song_id: input.songId,
            sort_order: rows.length + 1,
            performance_key: input.defaultKey,
          });
          const withoutNew = rows.map((row) => row.id);
          const orderedIds = [
            ...withoutNew.slice(0, index),
            created.data.id,
            ...withoutNew.slice(index),
          ];
          const idempotencyKey = crypto.randomUUID();
          const res = await reorderPraiseSetlistItems(
            setlistId,
            {
              ordered_ids: orderedIds,
              expected_item_count: orderedIds.length,
            },
            { idempotencyKey },
          );
          const items = res.data.items ?? [];
          const titles = await loadSongTitles(items.map((item) => item.song_id));
          titles.set(input.songId, input.title);
          applyPraise(res.data, titles);
          setSelectedId(created.data.id);
          flashRow(created.data.id);
          setReorderAnnouncement(`${input.title}을 ${index + 1}번째 위치에 넣었습니다.`);
          markSaved();
          if (duplicateCount > 0) {
            toast.message(`${input.title}을 다시 넣었습니다.`, {
              description: '같은 곡이 콘티에 두 번 이상 있을 수 있습니다.',
            });
          } else {
            toast.success(`${input.title}을 콘티에 넣었습니다.`);
          }
        } catch (err) {
          if (isConflict(err)) {
            const message =
              '다른 사람이 콘티를 먼저 바꿨습니다. 최신 목록을 다시 불러왔습니다.';
            toast.error(message);
            markError(message, () => {
              void reload();
            });
            await reload();
            return;
          }
          const message = toErrorMessage(err, '곡을 넣지 못했습니다.');
          markError(message);
          toast.error(message);
          await reload();
        }
      });
    },
    [
      applyPraise,
      canManage,
      flashRow,
      kind,
      markError,
      markSaved,
      reload,
      rows,
      runExclusive,
      setlistId,
    ],
  );

  useEffect(() => {
    return () => {
      if (flashTimerRef.current != null) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  return {
    kind,
    loading,
    error,
    canManage,
    reload,
    praise,
    choir,
    title,
    serviceDate,
    totalDuration,
    unknownCount,
    rows,
    selectedId,
    setSelectedId,
    selectedPraiseItem,
    selectedChoirPiece,
    songTitle: selectedPraiseItem ? songTitles.get(selectedPraiseItem.song_id) ?? null : null,
    saveState,
    saveMeta,
    moveItem,
    reorderItems,
    insertFromLibrary,
    saveItem,
    removeItem,
    addItem,
    reorderAnnouncement,
    flashId,
  };
}

export type { Song };
