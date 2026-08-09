import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  findGallery,
  formatChurchDate,
  GALLERIES,
  GALLERY_PHOTOS,
} from '@/features/church/content-fixtures';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { ViewerDialog } from '@/components/ui/viewer-dialog';
import { BackLink, ContentLayout, PostListItem } from '@/pages/church/content-layout';

export function ChurchGalleriesListPage() {
  return (
    <ContentLayout title="갤러리" description="교회 행사·예배 사진 앨범입니다.">
      <ul className="grid gap-2 sm:grid-cols-2">
        {GALLERIES.map((item) => (
          <li key={item.id}>
            <PostListItem
              to={`/church/galleries/${item.id}`}
              title={item.title}
              summary={item.description}
              meta={`${formatChurchDate(`${item.event_date}T00:00:00+09:00`)} · 사진 ${item.photo_count}장`}
              imageUrl={item.cover_src}
            />
          </li>
        ))}
      </ul>
    </ContentLayout>
  );
}

export function ChurchGalleryDetailPage() {
  const { id } = useParams();
  const gallery = findGallery(id);
  const [active, setActive] = useState<(typeof GALLERY_PHOTOS)[number] | null>(null);

  if (!gallery) {
    return (
      <ContentLayout title="앨범을 찾을 수 없습니다">
        <PageStatus
          status="empty"
          emptyTitle="없는 갤러리입니다"
          emptyAction={
            <Button asChild>
              <Link to="/church/galleries">갤러리</Link>
            </Button>
          }
        />
      </ContentLayout>
    );
  }

  return (
    <ContentLayout
      title={gallery.title}
      description={`${formatChurchDate(`${gallery.event_date}T00:00:00+09:00`)} · ${gallery.description}`}
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {GALLERY_PHOTOS.map((photo) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => setActive(photo)}
            className="group relative aspect-square overflow-hidden rounded-xl bg-muted text-left transition-[transform,opacity] duration-[var(--duration-fast)] ease-[var(--ease-out)] hover:opacity-95 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="absolute inset-0 bg-foreground/10 transition-colors duration-[var(--duration-fast)] group-hover:bg-foreground/20" />
            <span className="absolute inset-x-0 bottom-0 flex flex-col gap-0.5 bg-media-scrim-strong px-3 py-2.5 text-primary-foreground">
              <span className="text-sm font-medium">{photo.caption}</span>
              <span className="text-xs text-primary-foreground/80">미리보기</span>
            </span>
          </button>
        ))}
      </div>
      <BackLink to="/church/galleries" label="목록으로" />

      <ViewerDialog
        open={active !== null}
        onOpenChange={(open) => {
          if (!open) setActive(null);
        }}
        title={active ? `${gallery.title} · ${active.caption}` : gallery.title}
        alt={active ? `${gallery.title} ${active.caption} 사진 대체 설명` : gallery.title}
        downloadUrl={active ? `#gallery-${gallery.id}-${active.id}` : `#gallery-${gallery.id}`}
      >
        <div className="flex min-h-72 items-center justify-center rounded-xl bg-muted px-6 py-10 text-center text-sm text-muted-foreground">
          {active ? `${active.caption} 라이트박스` : '사진'}
        </div>
      </ViewerDialog>
    </ContentLayout>
  );
}
