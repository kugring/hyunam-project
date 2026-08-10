import { Link, useParams } from 'react-router-dom';
import { formatChurchDate, type ChurchMedia } from '@/features/church/content-fixtures';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { listMedia, resourceDownloadUrl } from '@/lib/api/resources/church-admin';
import { useList } from '@/lib/api/use-list';
import { BackLink, ContentLayout, DetailLead, PostListItem } from '@/pages/church/content-layout';

/**
 * 유튜브 주소에서 영상 id를 뽑는다. `watch?v=`·`youtu.be/`·`embed/` 세 모양을 받는다.
 *
 * 못 알아보면 `null`을 주고 화면은 링크로 떨어진다 — 주소가 이상하다고 영상을
 * 아예 못 보게 하는 것보다 낫다.
 */
function youtubeEmbedUrl(url: string | null): string | null {
  if (url === null) return null;
  const match = /(?:youtu\.be\/|[?&]v=|\/embed\/)([A-Za-z0-9_-]{11})/.exec(url);
  return match === null ? null : `https://www.youtube.com/embed/${match[1]}`;
}

/** 설교자·날짜를 한 줄로. 설교자를 아직 모르는 영상이 있어 빈 칸은 건너뛴다. */
function mediaMeta(item: ChurchMedia): string {
  return [item.preacher_name, formatChurchDate(`${item.service_date}T00:00:00+09:00`)]
    .filter((part) => part !== null && part !== '')
    .join(' · ');
}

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
  const { status, items, error } = useList(listMedia, []);
  const filtered = items.filter((m) => m.media_type === mediaType);

  return (
    <ContentLayout title={title} description={description} eyebrow="영상">
      <PageStatus
        status={status === 'ready' && filtered.length === 0 ? 'empty' : status}
        errorDescription={error ?? undefined}
        emptyTitle="등록된 영상이 없습니다"
      >
        <ul className="flex flex-col">
          {filtered.map((item) => (
            <li key={item.id}>
              <PostListItem
                to={`${basePath}/${item.id}`}
                title={item.title}
                summary={item.description ?? ''}
                meta={mediaMeta(item)}
                imageUrl="/church/sermon.png"
              />
            </li>
          ))}
        </ul>
      </PageStatus>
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
  const { status, items, error } = useList(listMedia, []);
  const item = items.find((m) => m.id === id && m.media_type === mediaType);

  if (status === 'loading' || status === 'error') {
    return (
      <ContentLayout title="영상">
        <PageStatus status={status} errorDescription={error ?? undefined} />
      </ContentLayout>
    );
  }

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
      visual={<MediaPlayer item={item} />}
    >
      <p className="text-sm tracking-wide text-muted-foreground">{mediaMeta(item)}</p>
      {item.description !== null && <DetailLead>{item.description}</DetailLead>}
      <BackLink to={listPath} label="목록으로" />
    </ContentLayout>
  );
}

/**
 * 영상 자리.
 *
 * 유튜브면 embed로 재생하고, 파일이면 권한 확인 API가 스트리밍하는 주소를 쓴다.
 * 주소를 못 알아보면 원문 링크로 떨어진다 — 재생만 못 할 뿐 영상은 볼 수 있어야 한다.
 */
function MediaPlayer({ item }: { item: ChurchMedia }) {
  const embed = youtubeEmbedUrl(item.external_url);

  if (embed !== null) {
    return (
      <iframe
        src={embed}
        title={item.title}
        className="aspect-video w-full border-0 bg-muted"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture"
        allowFullScreen
      />
    );
  }

  if (item.file_id !== null) {
    return (
      <video controls className="aspect-video w-full bg-muted" src={resourceDownloadUrl(item.file_id)}>
        <track kind="captions" />
      </video>
    );
  }

  return (
    <div className="flex aspect-video w-full items-center justify-center bg-muted">
      <p className="text-sm text-muted-foreground">
        {item.external_url === null ? (
          '재생할 영상이 없습니다.'
        ) : (
          <a href={item.external_url} className="text-primary underline-offset-4 hover:underline">
            영상 보러 가기
          </a>
        )}
      </p>
    </div>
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
