import { Link, useParams } from 'react-router-dom';
import {
  findMedia,
  formatChurchDate,
  MEDIA_ITEMS,
  type ChurchMedia,
} from '@/features/church/content-fixtures';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { BackLink, ContentLayout, DetailLead, PostListItem } from '@/pages/church/content-layout';

function MediaList({
  mediaType,
  title,
  description,
  basePath,
}: {
  mediaType: ChurchMedia['media_type'];
  title: string;
  description: string;
  basePath: string;
}) {
  const items = MEDIA_ITEMS.filter((m) => m.media_type === mediaType);

  return (
    <ContentLayout title={title} description={description} eyebrow="영상">
      <ul className="flex flex-col">
        {items.map((item) => (
          <li key={item.id}>
            <PostListItem
              to={`${basePath}/${item.id}`}
              title={item.title}
              summary={`${item.preacher} · ${item.duration_label}`}
              meta={formatChurchDate(`${item.service_date}T00:00:00+09:00`)}
              imageUrl="/church/sermon.png"
            />
          </li>
        ))}
      </ul>
    </ContentLayout>
  );
}

function MediaDetail({
  mediaType,
  listPath,
  listLabel,
}: {
  mediaType: ChurchMedia['media_type'];
  listPath: string;
  listLabel: string;
}) {
  const { id } = useParams();
  const item = findMedia(id, mediaType);

  if (!item) {
    return (
      <ContentLayout title="영상을 찾을 수 없습니다">
        <PageStatus
          status="empty"
          emptyTitle="없는 미디어입니다"
          emptyAction={
            <Button asChild variant="cta">
              <Link to={listPath}>{listLabel}</Link>
            </Button>
          }
        />
      </ContentLayout>
    );
  }

  return (
    <ContentLayout
      title={item.title}
      eyebrow="영상"
      visual={
        <div className="relative aspect-video w-full bg-muted">
          <img src="/church/worship.png" alt="" className="size-full object-cover opacity-55" />
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="rounded-full bg-background/85 px-5 py-3 text-sm font-medium text-foreground shadow-xs">
              영상 플레이어 (P7 연동)
            </span>
          </div>
        </div>
      }
    >
      <p className="text-sm tracking-wide text-muted-foreground">
        {item.preacher} · {formatChurchDate(`${item.service_date}T00:00:00+09:00`)} · {item.duration_label}
      </p>
      <DetailLead>{item.description}</DetailLead>
      <BackLink to={listPath} label="목록으로" />
    </ContentLayout>
  );
}

export function ChurchSermonsListPage() {
  return (
    <MediaList
      mediaType="SERMON"
      title="설교영상"
      description="주일·특별 설교를 이어서 듣습니다."
      basePath="/church/sermons"
    />
  );
}

export function ChurchSermonDetailPage() {
  return <MediaDetail mediaType="SERMON" listPath="/church/sermons" listLabel="설교 목록" />;
}

export function ChurchSpecialEventsListPage() {
  return (
    <MediaList
      mediaType="SPECIAL_EVENT"
      title="특별집회영상"
      description="특별집회·집회 영상을 모았습니다."
      basePath="/church/special-events"
    />
  );
}

export function ChurchSpecialEventDetailPage() {
  return (
    <MediaDetail mediaType="SPECIAL_EVENT" listPath="/church/special-events" listLabel="특별집회 목록" />
  );
}
