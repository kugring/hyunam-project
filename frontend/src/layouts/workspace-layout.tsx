import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import type { ReactNode, RefObject } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { useMediaQuery } from '@/lib/use-media-query';
import { cn } from '@/lib/utils';

/**
 * T-WorkspaceTriPane — 도메인 무지 3분할 워크스페이스 골격.
 * 채널 chrome은 WorshipLayout. loading/empty/error는 각 슬롯 호출측이 처리한다.
 */
export type WorkspaceLayoutProps = {
  /** 56px 단일 행 헤더 스트립. 히어로·앨범아트 금지. */
  header: ReactNode;
  /** 좌 메타 pane 내용. rail로 접힌 동안에는 렌더하지 않는다. */
  meta: ReactNode;
  /** 좌 pane 접힘 시 rail(48px)에 세로로 표시할 짧은 라벨. */
  metaRailLabel: string;
  /** 중앙 pane. 스크롤 소유자. */
  children: ReactNode;
  /** 우 인스펙터. null이면 lg에서 2분할, md 이하에서 Sheet를 열지 않는다. */
  inspector: ReactNode | null;
  /** md 이하 Sheet 제목. 실제 헤더로 쓴다(sr-only 아님). */
  inspectorTitle: string;
  inspectorOpen: boolean;
  onInspectorOpenChange: (open: boolean) => void;
  metaCollapsed: boolean;
  onMetaCollapsedChange: (collapsed: boolean) => void;
  /** Sheet 닫힘 후 포커스를 돌려줄 대상. 없으면 Radix 기본. */
  inspectorReturnFocusRef?: RefObject<HTMLElement | null>;
  className?: string;
};

export function WorkspaceLayout({
  header,
  meta,
  metaRailLabel,
  children,
  inspector,
  inspectorTitle,
  inspectorOpen,
  onInspectorOpenChange,
  metaCollapsed,
  onMetaCollapsedChange,
  inspectorReturnFocusRef,
  className,
}: WorkspaceLayoutProps) {
  const isLg = useMediaQuery('(min-width: 1024px)');
  const isMd = useMediaQuery('(min-width: 768px)');
  const showInspectorPane = isLg && inspector != null;
  const showInspectorSheet = !isLg && inspector != null;
  const sheetSide = isMd ? 'right' : 'bottom';

  const collapseLabel = metaCollapsed
    ? `${metaRailLabel} 패널 펼치기`
    : `${metaRailLabel} 패널 접기`;

  return (
    <div
      data-template="T-WorkspaceTriPane"
      className={cn(
        'flex h-[calc(100dvh-3.5rem)] flex-col overflow-hidden bg-background text-foreground',
        /* 3.5rem = WorshipTopBar h-14. 사이드바는 셸이 담당 */
        className,
      )}
    >
      <div className="flex h-14 shrink-0 items-center border-b border-border bg-area-worship-soft/35 px-3 lg:px-4">
        {header}
      </div>

      <div
        className={cn(
          'flex min-h-0 flex-1',
          isLg &&
            showInspectorPane &&
            (metaCollapsed
              ? 'lg:grid lg:grid-cols-[3rem_minmax(0,1fr)_24rem]'
              : 'lg:grid lg:grid-cols-[16rem_minmax(0,1fr)_24rem]'),
          isLg &&
            !showInspectorPane &&
            (metaCollapsed
              ? 'lg:grid lg:grid-cols-[3rem_minmax(0,1fr)]'
              : 'lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]'),
          !isLg && 'flex-row',
        )}
      >
        <aside
          aria-label={metaRailLabel}
          className={cn(
            'flex min-h-0 shrink-0 flex-col overflow-y-auto border-r border-border',
            metaCollapsed ? 'w-12' : 'w-64',
            isLg && 'lg:w-auto',
          )}
        >
          <div
            className={cn(
              'sticky top-0 z-10 flex shrink-0 items-center border-b border-border bg-background p-1',
              metaCollapsed ? 'justify-center' : 'justify-end',
            )}
          >
            <button
              type="button"
              aria-label={collapseLabel}
              aria-expanded={!metaCollapsed}
              className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              onClick={() => onMetaCollapsedChange(!metaCollapsed)}
            >
              {metaCollapsed ? (
                <PanelLeftOpen className="size-5" aria-hidden />
              ) : (
                <PanelLeftClose className="size-5" aria-hidden />
              )}
            </button>
          </div>

          {metaCollapsed ? (
            <div className="flex flex-1 items-start justify-center py-3">
              <span className="text-xs text-muted-foreground [writing-mode:vertical-rl]">
                {metaRailLabel}
              </span>
            </div>
          ) : (
            <div className="p-3">{meta}</div>
          )}
        </aside>

        <section aria-label="본문" className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          {children}
        </section>

        {showInspectorPane ? (
          <aside
            aria-label={inspectorTitle}
            className="min-h-0 overflow-y-auto border-l border-border"
          >
            <div className="p-3">{inspector}</div>
          </aside>
        ) : null}
      </div>

      {showInspectorSheet ? (
        <Sheet open={inspectorOpen} onOpenChange={onInspectorOpenChange}>
          <SheetContent
            side={sheetSide}
            className={cn(
              'rounded-none shadow-none',
              sheetSide === 'bottom' && 'h-[85dvh]',
            )}
            onCloseAutoFocus={(event) => {
              const target = inspectorReturnFocusRef?.current;
              if (target) {
                event.preventDefault();
                target.focus();
              }
            }}
          >
            <SheetHeader>
              <SheetTitle>{inspectorTitle}</SheetTitle>
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto">{inspector}</div>
          </SheetContent>
        </Sheet>
      ) : null}
    </div>
  );
}
