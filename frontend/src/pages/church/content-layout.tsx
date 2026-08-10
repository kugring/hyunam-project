import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type ContentLayoutProps = {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: ReactNode;
  /** 상세 상단 사진·미디어 앵커 (장식 그라데 대체용) */
  visual?: ReactNode;
  children: ReactNode;
  className?: string;
};

/** 공개 Church 상세·목록 공통 — 랜딩 리듬(여백·타이포), 카드 벽 금지 */
export function ContentLayout({
  title,
  description,
  eyebrow = '현암교회',
  actions,
  visual,
  children,
  className,
}: ContentLayoutProps) {
  return (
    <div className={cn('mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 py-12 lg:gap-14 lg:px-8 lg:py-20', className)}>
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold tracking-[0.18em] text-area-church-text uppercase">{eyebrow}</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight lg:text-5xl lg:leading-tight">{title}</h1>
          <span className="mt-5 block h-1 w-14 rounded-full bg-highlight" aria-hidden />
          {description ? <p className="mt-5 max-w-xl text-base text-muted-foreground lg:text-md">{description}</p> : null}
        </div>
        {actions ? <div className="shrink-0">{actions}</div> : null}
      </div>
      {visual ? <div className="overflow-hidden rounded-2xl bg-muted">{visual}</div> : null}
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
  /** 영상·갤러리 등 미디어 행일 때 */
  imageUrl?: string;
};

/** 구분선·타이포 행 — hover 카드 박스 금지 */
export function PostListItem({ to, title, summary, meta, badge, imageUrl }: PostListItemProps) {
  return (
    <Link
      to={to}
      className="group flex gap-4 border-b border-border py-6 transition-[colors,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)] first:border-t hover:translate-x-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-6"
    >
      {imageUrl ? (
        <div className="relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-xl bg-muted sm:w-32">
          <img src={imageUrl} alt="" className="size-full object-cover transition-transform duration-[var(--duration-slow)] ease-[var(--ease-out)] group-hover:scale-[1.03]" />
        </div>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-8">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            {badge ? <Badge variant="brand">{badge}</Badge> : null}
            <h2 className="text-xl font-medium tracking-tight group-hover:text-primary lg:text-2xl">
              {title}
            </h2>
          </div>
          <p className="mt-2 line-clamp-2 text-muted-foreground">{summary}</p>
        </div>
        <p className="shrink-0 text-sm tabular-nums text-muted-foreground">{meta}</p>
      </div>
    </Link>
  );
}

type DetailMetaProps = {
  author?: string;
  dateLabel: string;
};

export function DetailMeta({ author, dateLabel }: DetailMetaProps) {
  return (
    <p className="text-sm tracking-wide text-muted-foreground">
      {author ? <span>{author} · </span> : null}
      <time className="tabular-nums">{dateLabel}</time>
    </p>
  );
}

/**
 * `text-primary`(rose/11)는 두 모드에서 값이 같아 다크 배경 위 3.59:1로 미달한다.
 * rose 계열 텍스트는 AA를 보장하는 `area-church-text`(rose/12)를 쓴다.
 */
export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="inline-flex text-md font-medium text-area-church-text underline-offset-4 transition-colors hover:underline"
    >
      {label}
    </Link>
  );
}

/** 상세 본문 앞 요약 — 에디토리얼 pull 톤 */
export function DetailLead({ children }: { children: ReactNode }) {
  return (
    <p className="max-w-3xl border-l-4 border-highlight pl-5 text-lg leading-relaxed text-foreground lg:text-xl">
      {children}
    </p>
  );
}
