import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BULLETINS, findBulletin, formatChurchDate } from '@/features/church/content-fixtures';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { ViewerDialog } from '@/components/ui/viewer-dialog';
import { BackLink, ContentLayout, PostListItem } from '@/pages/church/content-layout';

export function ChurchBulletinsListPage() {
  return (
    <ContentLayout title="주보" description="주일 주보를 열람합니다.">
      <ul className="flex flex-col gap-2">
        {BULLETINS.map((item) => (
          <li key={item.id}>
            <PostListItem
              to={`/church/bulletins/${item.id}`}
              title={item.title}
              summary={`${item.page_count}페이지`}
              meta={formatChurchDate(`${item.service_date}T00:00:00+09:00`)}
            />
          </li>
        ))}
      </ul>
    </ContentLayout>
  );
}

export function ChurchBulletinViewerPage() {
  const { id } = useParams();
  const bulletin = findBulletin(id);
  const [open, setOpen] = useState(true);

  if (!bulletin) {
    return (
      <ContentLayout title="주보를 찾을 수 없습니다">
        <PageStatus
          status="empty"
          emptyTitle="없는 주보입니다"
          emptyAction={
            <Button asChild>
              <Link to="/church/bulletins">주보 목록</Link>
            </Button>
          }
        />
      </ContentLayout>
    );
  }

  return (
    <ContentLayout
      title={bulletin.title}
      description={formatChurchDate(`${bulletin.service_date}T00:00:00+09:00`)}
      actions={
        <Button type="button" onClick={() => setOpen(true)}>
          뷰어 열기
        </Button>
      }
    >
      <p className="text-muted-foreground">
        PDF·이미지 뷰어 골격입니다. 원본 파일 스트리밍은 P7 파일 API와 연결합니다.
      </p>
      <p className="text-sm">페이지 수: {bulletin.page_count}</p>
      <BackLink to="/church/bulletins" label="목록으로" />

      <ViewerDialog
        open={open}
        onOpenChange={setOpen}
        title={bulletin.title}
        alt={`${bulletin.title} 주보 미리보기 대체 설명`}
        downloadUrl={`#bulletin-${bulletin.id}`}
        downloadLabel="원본 내려받기(미리보기)"
      >
        <div className="flex min-h-72 items-center justify-center rounded-xl bg-muted px-6 py-10 text-center text-sm text-muted-foreground">
          주보 미리보기 영역 (
          <span className="tabular-nums">{bulletin.page_count}</span>페이지)
        </div>
      </ViewerDialog>
    </ContentLayout>
  );
}
