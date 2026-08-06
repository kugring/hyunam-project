import { Link, useParams } from 'react-router-dom';
import {
  findMedia,
  formatChurchDate,
  MEDIA_ITEMS,
  type ChurchMediaItem,
} from '@/church/content-fixtures';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { BackLink, ContentLayout, PostListItem } from '@/pages/church/content-layout';

function MediaList({
  kind,
  title,
  description,
  basePath,
}: {
  kind: ChurchMediaItem['kind'];
  title: string;
  description: string;
  basePath: string;
}) {
  const items = MEDIA_ITEMS.filter((m) => m.kind === kind);

  return (
    <ContentLayout title={title} description={description}>
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.id}>
            <PostListItem
              to={`${basePath}/${item.id}`}
              title={item.title}
              summary={`${item.preacher} · ${item.duration_label}`}
              meta={formatChurchDate(`${item.service_date}T00:00:00+09:00`)}
            />
          </li>
        ))}
      </ul>
    </ContentLayout>
  );
}

function MediaDetail({
  kind,
  listPath,
  listLabel,
}: {
  kind: ChurchMediaItem['kind'];
  listPath: string;
  listLabel: string;
}) {
  const { id } = useParams();
  const item = findMedia(id, kind);

  if (!item) {
    return (
      <ContentLayout title="영상을 찾을 수 없습니다">
        <PageStatus
          status="empty"
          emptyTitle="없는 미디어입니다"
          emptyAction={
            <Button asChild>
              <Link to={listPath}>{listLabel}</Link>
            </Button>
          }
        />
      </ContentLayout>
    );
  }

  return (
    <ContentLayout title={item.title} description={item.summary}>
      <p className="text-sm text-muted-foreground">
        {item.preacher} · {formatChurchDate(`${item.service_date}T00:00:00+09:00`)} · {item.duration_label}
      </p>
      <div className="flex aspect-video max-w-3xl items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 text-sm text-muted-foreground">
        영상 플레이어 자리 (P7 연동)
      </div>
      <BackLink to={listPath} label="목록으로" />
    </ContentLayout>
  );
}

export function ChurchSermonsListPage() {
  return (
    <MediaList
      kind="SERMON"
      title="설교영상"
      description="주일·특별 설교 영상 목록입니다."
      basePath="/church/sermons"
    />
  );
}

export function ChurchSermonDetailPage() {
  return <MediaDetail kind="SERMON" listPath="/church/sermons" listLabel="설교 목록" />;
}

export function ChurchSpecialEventsListPage() {
  return (
    <MediaList
      kind="SPECIAL_EVENT"
      title="특별집회영상"
      description="특별집회·집회 영상 목록입니다."
      basePath="/church/special-events"
    />
  );
}

export function ChurchSpecialEventDetailPage() {
  return (
    <MediaDetail kind="SPECIAL_EVENT" listPath="/church/special-events" listLabel="특별집회 목록" />
  );
}
