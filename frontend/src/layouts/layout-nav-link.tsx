import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';

type LayoutNavLinkProps = {
  to: string;
  children: ReactNode;
  end?: boolean;
};

export function LayoutNavLink({ to, children, end }: LayoutNavLinkProps) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'rounded-md px-3 py-2 text-base transition-colors',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          isActive
            ? 'bg-primary text-primary-foreground font-semibold'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground active:bg-muted/80',
        )
      }
    >
      {children}
    </NavLink>
  );
}
