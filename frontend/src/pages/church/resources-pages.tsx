import { Link, useParams } from 'react-router-dom';
import { formatChurchDate } from '@/features/church/content-fixtures';
import { useList } from '@/lib/api/use-list';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import {
  isLive,
  listResourceFiles,
  resourceDownloadUrl,
} from '@/lib/api/resources/church-admin';
import { BackLink, ContentLayout, PostListItem } from '@/pages/church/content-layout';

export function ChurchResourcesListPage() {
  const { status, items, error } = useList(listResourceFiles, []);

  return (
    <ContentLayout title="전교인 자료실" description="안내·교육 자료를 내려받습니다.">
      <PageStatus
        status={status}
        errorDescription={error ?? undefined}
        emptyTitle="등록된 자료가 없습니다"
      >
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.id}>
              <PostListItem
                to={`/church/resources/${item.id}`}
                title={item.title}
                summary={item.description ?? ''}
                meta={[item.category, formatChurchDate(item.created_at)]
                  .filter((part) => part !== null)
                  .join(' · ')}
              />
            </li>
          ))}
        </ul>
      </PageStatus>
    </ContentLayout>
  );
}

export function ChurchResourceDetailPage() {
  const { id } = useParams();
  // 자료실에는 단건 조회 라우트가 없다. 목록에서 찾는다.
  const { status, items, error } = useList(listResourceFiles, []);
  const item = items.find((row) => row.id === id);

  if (status === 'loading' || status === 'error') {
    return (
      <ContentLayout title="전교인 자료실">
        <PageStatus status={status} errorDescription={error ?? undefined} />
      </ContentLayout>
    );
  }

  if (!item) {
    return (
      <ContentLayout title="자료를 찾을 수 없습니다">
        <PageStatus
          status="empty"
          emptyTitle="없는 자료입니다"
          emptyAction={
            <Button asChild>
              <Link to="/church/resources">자료실</Link>
            </Button>
          }
        />
      </ContentLayout>
    );
  }

  return (
    <ContentLayout title={item.title} description={item.description ?? undefined}>
      <dl className="grid max-w-xl gap-2 text-sm">
        <div className="flex justify-between gap-4 border-b border-border py-2">
          <dt className="text-muted-foreground">분류</dt>
          <dd>{item.category ?? '—'}</dd>
        </div>
        <div className="flex justify-between gap-4 border-b border-border py-2">
          <dt className="text-muted-foreground">등록일</dt>
          <dd>{formatChurchDate(item.created_at)}</dd>
        </div>
        <div className="flex justify-between gap-4 border-b border-border py-2">
          <dt className="text-muted-foreground">파일</dt>
          <dd className="font-medium">{item.file_name}</dd>
        </div>
      </dl>
      {/* 다운로드는 쓰기가 아니다 — 권한 확인 API가 스트리밍하는 GET이라 <a href>로 브라우저에 맡긴다. */}
      {isLive() ? (
        <Button asChild>
          <a href={resourceDownloadUrl(item.file_id)} download={item.file_name}>
            다운로드
          </a>
        </Button>
      ) : (
        // fixture 모드에는 서버가 없어 링크가 404가 된다. 내려받은 척하지 않는다.
        <Button
          type="button"
          onClick={() => toast.error('실 서버에 연결해야 내려받을 수 있습니다.')}
        >
          다운로드
        </Button>
      )}
      {!isLive() && (
        <p className="text-sm text-muted-foreground">
          지금은 예시 데이터입니다. 내려받기는 실 서버에 연결해야 처리됩니다.
        </p>
      )}
      <BackLink to="/church/resources" label="목록으로" />
    </ContentLayout>
  );
}
