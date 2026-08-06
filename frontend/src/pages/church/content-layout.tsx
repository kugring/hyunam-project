import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

type ContentLayoutProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
};

export function ContentLayout({ title, description, actions, children, className }: ContentLayoutProps) {
  return (
    <div className={cn('mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 lg:p-8', className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">{title}</h1>
          {description ? <p className="mt-1 text-muted-foreground">{description}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}

type PostListItemProps = {
  to: string;
  title: string;
  summary: string;
  meta: string;
  badge?: string;
};

export function PostListItem({ to, title, summary, meta, badge }: PostListItemProps) {
  return (
    <Link
      to={to}
      className="block rounded-lg border border-border bg-card px-4 py-3 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex flex-wrap items-center gap-2">
        {badge ? (
          <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
            {badge}
          </span>
        ) : null}
        <h2 className="text-base font-medium">{title}</h2>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{summary}</p>
      <p className="mt-2 text-xs text-muted-foreground">{meta}</p>
    </Link>
  );
}

type DetailMetaProps = {
  author?: string;
  dateLabel: string;
};

export function DetailMeta({ author, dateLabel }: DetailMetaProps) {
  return (
    <p className="text-sm text-muted-foreground">
      {author ? <span>{author} · </span> : null}
      {dateLabel}
    </p>
  );
}

export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="text-sm text-primary underline-offset-4 hover:underline">
      {label}
    </Link>
  );
}
