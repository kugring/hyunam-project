import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { AddSetlistItemDialog } from '@/components/worship/setlists/add-setlist-item-dialog';
import { SetlistItemInspector } from '@/components/worship/setlists/setlist-item-inspector';
import {
  SetlistItemsPane,
  SetlistItemsSkeleton,
} from '@/components/worship/setlists/setlist-items-pane';
import { SetlistMetaPane } from '@/components/worship/setlists/setlist-meta-pane';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { ReadOnlyNotice } from '@/components/ui/read-only-notice';
import { SaveIndicator } from '@/components/ui/save-indicator';
import { Skeleton } from '@/components/ui/skeleton';
import {
  formatSetlistDurationSummary,
} from '@/features/worship/format-setlist-duration';
import { formatServiceDate } from '@/features/worship/worship-fixtures';
import { useSetlistWorkspace } from '@/features/worship/use-setlist-workspace';
import { WorkspaceLayout } from '@/layouts/workspace-layout';
import { usePersistentState } from '@/lib/use-persistent-state';

type SetlistWorkspacePageProps = {
  kind: 'praise' | 'choir';
};

/**
 * Praise/Choir 콘티 워크스페이스.
 * `/edit`와 상세가 같은 화면을 쓰며, 권한에 따라 편집 컨트롤을 숨긴다.
 */
export function SetlistWorkspacePage({ kind }: SetlistWorkspacePageProps) {
  const { id: orgId, setlistId } = useParams();
  const workspace = useSetlistWorkspace({ kind, setlistId, orgId });
  const [metaCollapsed, setMetaCollapsed] = usePersistentState(
    `worship.setlist.metaCollapsed.${kind}`,
    false,
    (raw) => (typeof raw === 'boolean' ? raw : null),
  );
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const rowRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const listBase =
    kind === 'praise' ? `/worship/praises/${orgId}/setlists` : `/worship/choirs/${orgId}/setlists`;

  function openInspector(itemId: string, focusEl: HTMLElement | null) {
    workspace.setSelectedId(itemId);
    returnFocusRef.current = focusEl;
    setInspectorOpen(true);
  }

  if (!orgId || !setlistId) {
    return (
      <div className="p-6">
        <PageStatus status="empty" emptyTitle="콘티 경로가 올바르지 않습니다." />
      </div>
    );
  }

  if (workspace.loading) {
    return (
      <WorkspaceLayout
        header={
          <div className="flex w-full min-w-0 items-center gap-3">
            <Skeleton className="size-9 shrink-0" />
            <div className="min-w-0 flex-1 flex flex-col gap-1.5">
              <Skeleton className="h-5 w-48 max-w-full" />
              <Skeleton className="h-3 w-40 max-w-full" />
            </div>
            {/* SaveIndicator/ReadOnlyNotice 슬롯 폭 예약 — 로드 후 시프트 완화 */}
            <Skeleton className="h-8 w-24 shrink-0" />
          </div>
        }
        meta={
          <div className="flex flex-col gap-3">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        }
        metaRailLabel="메타"
        metaCollapsed={metaCollapsed}
        onMetaCollapsedChange={setMetaCollapsed}
        inspector={
          <div className="flex flex-col gap-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        }
        inspectorTitle="항목"
        inspectorOpen={false}
        onInspectorOpenChange={() => undefined}
      >
        <SetlistItemsSkeleton />
      </WorkspaceLayout>
    );
  }

  if (workspace.error || (!workspace.praise && !workspace.choir)) {
    return (
      <div className="flex h-[calc(100dvh-3.5rem)] flex-col items-center justify-center gap-4 p-6">
        <PageStatus
          status="error"
          errorTitle="콘티를 열 수 없습니다"
          errorDescription={workspace.error ?? '알 수 없는 오류'}
          errorAction={
            <div className="flex gap-2">
              <Button type="button" onClick={() => void workspace.reload()}>
                다시 시도
              </Button>
              <Button asChild variant="outline">
                <Link to={listBase}>목록으로</Link>
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  const nextSortOrder = workspace.rows.length + 1;
  const selectedTitle =
    workspace.rows.find((row) => row.id === workspace.selectedId)?.title ?? '항목';

  return (
    <>
      <WorkspaceLayout
        header={
          <div className="flex w-full min-w-0 items-center gap-3">
            <Button
              asChild
              variant="ghost"
              size="sm"
              aria-label="콘티 목록"
              className="size-9 shrink-0 px-0"
            >
              <Link to={listBase}>
                <ArrowLeft className="size-5" aria-hidden />
              </Link>
            </Button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-base font-semibold lg:text-lg">{workspace.title}</h1>
              <p className="truncate text-xs text-muted-foreground tabular-nums">
                {formatServiceDate(workspace.serviceDate)}
                <span className="mx-1.5 text-border">·</span>
                <span className="font-medium text-foreground">
                  {workspace.rows.length}곡
                </span>
                <span className="mx-1.5 text-border">·</span>
                <span className="font-medium text-foreground">
                  {formatSetlistDurationSummary(workspace.totalDuration, workspace.unknownCount)}
                </span>
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {!workspace.canManage ? (
                <ReadOnlyNotice
                  variant="strip"
                  reason="읽기 전용"
                  requirement="편집은 조직 관리 권한이 필요합니다."
                />
              ) : (
                <SaveIndicator state={workspace.saveState} variant="compact" />
              )}
            </div>
          </div>
        }
        meta={
          <div className="-m-3 flex h-[calc(100dvh-10.25rem)] max-h-[calc(100dvh-10.25rem)] flex-col">
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain p-3">
              {!workspace.canManage ? (
                <ReadOnlyNotice
                  variant="block"
                  reason="이 콘티는 읽기 전용입니다."
                  requirement="편집·순서 변경·항목 추가는 ORG_MANAGE 권한이 필요합니다."
                />
              ) : null}
              <SetlistMetaPane
                kind={kind}
                orgId={orgId}
                canManage={workspace.canManage}
                praise={workspace.praise}
                choir={workspace.choir}
                onSave={workspace.saveMeta}
                showLineupEditHint={false}
              />
            </div>
            <p className="shrink-0 border-t border-border bg-background px-3 py-3 text-xs leading-5 text-muted-foreground">
              편성 수정은 편성 화면에서 합니다.
            </p>
          </div>
        }
        metaRailLabel="메타"
        metaCollapsed={metaCollapsed}
        onMetaCollapsedChange={setMetaCollapsed}
        inspector={
          <SetlistItemInspector
            kind={kind}
            canManage={workspace.canManage}
            songTitle={workspace.songTitle}
            praiseItem={workspace.selectedPraiseItem}
            choirPiece={workspace.selectedChoirPiece}
            onSave={workspace.saveItem}
            onRemove={workspace.removeItem}
          />
        }
        inspectorTitle={selectedTitle}
        inspectorOpen={inspectorOpen}
        onInspectorOpenChange={setInspectorOpen}
        inspectorReturnFocusRef={returnFocusRef}
      >
        <SetlistItemsPane
          kind={kind}
          rows={workspace.rows}
          selectedId={workspace.selectedId}
          canManage={workspace.canManage}
          totalDuration={workspace.totalDuration}
          unknownCount={workspace.unknownCount}
          reorderAnnouncement={workspace.reorderAnnouncement}
          flashId={workspace.flashId}
          onSelect={openInspector}
          onMove={(id, dir) => void workspace.moveItem(id, dir)}
          onReorder={(orderedIds, context) => void workspace.reorderItems(orderedIds, context)}
          onInsertFromLibrary={(event) => void workspace.insertFromLibrary(event)}
          onRemoveByDrag={(id) => void workspace.removeItem(id)}
          onAdd={() => {
            returnFocusRef.current = document.activeElement as HTMLElement | null;
            setAddOpen(true);
          }}
          rowRefs={rowRefs}
        />
      </WorkspaceLayout>

      {workspace.canManage ? (
        <AddSetlistItemDialog
          kind={kind}
          open={addOpen}
          onOpenChange={(open) => {
            setAddOpen(open);
            if (!open) {
              const target = returnFocusRef.current;
              returnFocusRef.current = null;
              queueMicrotask(() => target?.focus());
            }
          }}
          nextSortOrder={nextSortOrder}
          onAdd={workspace.addItem}
        />
      ) : null}
    </>
  );
}

export function PraiseSetlistWorkspacePage() {
  return <SetlistWorkspacePage kind="praise" />;
}

export function ChoirSetlistWorkspacePage() {
  return <SetlistWorkspacePage kind="choir" />;
}
