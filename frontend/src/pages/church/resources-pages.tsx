import { Link, useParams } from 'react-router-dom';
import { findResource, formatChurchDate, RESOURCES } from '@/features/church/content-fixtures';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { BackLink, ContentLayout, PostListItem } from '@/pages/church/content-layout';

export function ChurchResourcesListPage() {
  return (
    <ContentLayout title="전교인 자료실" description="안내·교육 자료를 내려받습니다.">
      <ul className="flex flex-col gap-2">
        {RESOURCES.map((item) => (
          <li key={item.id}>
            <PostListItem
              to={`/church/resources/${item.id}`}
              title={item.title}
              summary={item.description}
              meta={`${item.category} · ${formatChurchDate(item.created_at)}`}
            />
          </li>
        ))}
      </ul>
    </ContentLayout>
  );
}

export function ChurchResourceDetailPage() {
  const { id } = useParams();
  const item = findResource(id);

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
    <ContentLayout title={item.title} description={item.description}>
      <dl className="grid max-w-xl gap-2 text-sm">
        <div className="flex justify-between gap-4 border-b border-border py-2">
          <dt className="text-muted-foreground">분류</dt>
          <dd>{item.category}</dd>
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
      <Button
        type="button"
        onClick={() => toast.message('파일 다운로드는 P7 권한 확인 API와 연결합니다.')}
      >
        다운로드
      </Button>
      <BackLink to="/church/resources" label="목록으로" />
    </ContentLayout>
  );
}
