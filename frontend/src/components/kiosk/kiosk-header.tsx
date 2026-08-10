import { cn } from "@/lib/utils";

export type KioskCategory = { id: string; label: string };

export function KioskHeader({
  categories,
  activeId,
  onSelect,
  className,
}: {
  categories: KioskCategory[];
  activeId: string;
  onSelect: (id: string) => void;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "flex h-[72px] shrink-0 items-center justify-between gap-4 bg-cta pr-5 pl-6",
        className,
      )}
    >
      <span className="shrink-0 text-[2rem] font-semibold leading-none tracking-wide text-cta-foreground">
        Jraum
      </span>

      <nav aria-label="메뉴 카테고리" className="flex min-w-0 flex-1 justify-end gap-4 overflow-x-auto">
        {categories.map((c) => {
          const active = c.id === activeId;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelect(c.id)}
              aria-current={active ? "true" : undefined}
              className={cn(
                "flex h-11 shrink-0 items-center justify-center rounded-full px-6 text-xl",
                "transition-[background-color,border-color,color,transform,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-out)]",
                "active:scale-[0.96]",
                /* 활성 = 면 + 글자색 + 굵기, 신호 3개 — 색 단독 금지(§5-1) */
                active
                  ? "border-2 border-transparent bg-background font-semibold text-area-jraum-text shadow-xs"
                  : "border-2 border-white/50 bg-white/30 text-cta-foreground backdrop-blur-[2px] hover:bg-white/40",
              )}
            >
              {c.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
