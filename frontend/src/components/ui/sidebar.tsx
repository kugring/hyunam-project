import { Menu } from 'lucide-react';
import { createContext, useContext, useState, type ComponentProps, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

/*
 * Sidebar — 교회 관리·카페지기 셸용 단순 레이아웃.
 * shadcn cookie/provider 전체 세트는 넣지 않는다. 접힘·모바일 Sheet만.
 */

type SidebarContextValue = {
  openMobile: boolean;
  setOpenMobile: (open: boolean) => void;
};

const SidebarContext = createContext<SidebarContextValue | null>(null);

function useSidebar() {
  const ctx = useContext(SidebarContext);
  if (!ctx) throw new Error('Sidebar 컴포넌트는 SidebarProvider 안에서 써야 한다.');
  return ctx;
}

export function SidebarProvider({ children }: { children: ReactNode }) {
  const [openMobile, setOpenMobile] = useState(false);
  return (
    <SidebarContext.Provider value={{ openMobile, setOpenMobile }}>{children}</SidebarContext.Provider>
  );
}

export function Sidebar({
  className,
  children,
  title,
  ...props
}: ComponentProps<'aside'> & { title?: string }) {
  const { openMobile, setOpenMobile } = useSidebar();

  return (
    <>
      <aside
        data-slot="sidebar"
        className={cn('hidden w-56 shrink-0 lg:block', className)}
        {...props}
      >
        {title && <p className="mb-3 text-lg font-semibold">{title}</p>}
        {children}
      </aside>

      <Sheet open={openMobile} onOpenChange={setOpenMobile}>
        <SheetContent side="left" className="w-72 p-4" showClose>
          <SheetHeader>
            <SheetTitle>{title ?? '메뉴'}</SheetTitle>
          </SheetHeader>
          <div className="mt-4 flex flex-col gap-1">{children}</div>
        </SheetContent>
      </Sheet>
    </>
  );
}

export function SidebarTrigger({ className }: { className?: string }) {
  const { setOpenMobile } = useSidebar();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={cn('lg:hidden', className)}
      onClick={() => setOpenMobile(true)}
      aria-label="메뉴 열기"
    >
      <Menu className="size-5" />
      <span>메뉴</span>
    </Button>
  );
}

export function SidebarNav({ className, ...props }: ComponentProps<'nav'>) {
  return <nav data-slot="sidebar-nav" className={cn('flex flex-col gap-1', className)} {...props} />;
}
