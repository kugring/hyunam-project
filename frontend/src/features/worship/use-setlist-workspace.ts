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
  memo: string | null;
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
      memo: item.repeat_note ?? item.tempo_note,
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
      memo: piece.note,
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
  const savedTimerRef = useRef<number | null>(null);
  const loadSeq = useRef(0);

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

  const moveItem = useCallback(
    async (itemId: string, direction: -1 | 1) => {
      if (!setlistId || !canManage) return;
      const currentIds = rows.map((row) => row.id);
      const index = currentIds.indexOf(itemId);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= currentIds.length) return;

      const orderedIds = currentIds.slice();
      const [removed] = orderedIds.splice(index, 1);
      orderedIds.splice(target, 0, removed!);

      const snapshotPraise = praise;
      const snapshotChoir = choir;

      // 낙관적 로컬 순서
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

      setReorderAnnouncement(`${target + 1}번으로 이동했습니다.`);
      setSaveState({ kind: 'saving' });

      try {
        if (kind === 'praise') {
          const res = await reorderPraiseSetlistItems(setlistId, {
            ordered_ids: orderedIds,
            expected_item_count: orderedIds.length,
          });
          const items = res.data.items ?? [];
          const titles = await loadSongTitles(items.map((item) => item.song_id));
          applyPraise(res.data, titles);
        } else {
          const res = await reorderChoirSetlistPieces(setlistId, {
            ordered_ids: orderedIds,
            expected_item_count: orderedIds.length,
          });
          applyChoir(res.data);
        }
        markSaved();
      } catch (err) {
        if (snapshotPraise) setPraise(snapshotPraise);
        if (snapshotChoir) setChoir(snapshotChoir);
        const message = toErrorMessage(err, '순서를 바꾸지 못했습니다.');
        if (isConflict(err)) {
          toast.error(message);
          markError(message, () => {
            void reload();
          });
          await reload();
          return;
        }
        markError(message, () => {
          void moveItem(itemId, direction);
        });
        toast.error(message);
      }
    },
    [
      applyChoir,
      applyPraise,
      canManage,
      choir,
      kind,
      markError,
      markSaved,
      praise,
      reload,
      rows,
      setlistId,
    ],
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
            // duration 합은 서버 상세에만 있으므로 재조회가 정확하다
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

  const removeItem = useCallback(
    async (itemId: string) => {
      if (!canManage) return;
      setSaveState({ kind: 'saving' });
      try {
        if (kind === 'praise') await archivePraiseSetlistItem(itemId);
        else await archiveChoirSetlistPiece(itemId);
        await reload();
        markSaved();
        toast.success('항목을 목록에서 뺐습니다.');
      } catch (err) {
        const message = toErrorMessage(err, '항목을 삭제하지 못했습니다.');
        markError(message);
        toast.error(message);
        throw err;
      }
    },
    [canManage, kind, markError, markSaved, reload],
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
        } else {
          const created = await addChoirSetlistPiece(setlistId, body as CreateChoirSetlistPieceBody);
          await reload();
          setSelectedId(created.data.id);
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
    [canManage, kind, markError, markSaved, reload, setlistId],
  );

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
    saveItem,
    removeItem,
    addItem,
    reorderAnnouncement,
  };
}

export type { Song };
