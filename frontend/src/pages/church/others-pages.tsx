import { Link, useParams } from 'react-router-dom';
import { findOther, OTHERS } from '@/features/church/org-fixtures';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { BackLink, ContentLayout, PostListItem } from '@/pages/church/content-layout';

export function ChurchOthersListPage() {
  return (
    <ContentLayout title="기타 조직" description="부서·찬양·성가대에 속하지 않는 기타 조직입니다.">
      <ul className="flex flex-col gap-2">
        {OTHERS.map((item) => (
          <li key={item.id}>
            <PostListItem
              to={`/church/others/${item.id}`}
              title={item.name}
              summary={item.description}
              meta={`모임장 ${item.leader_name} · 구성원 ${item.members.length}명`}
            />
          </li>
        ))}
      </ul>
    </ContentLayout>
  );
}

export function ChurchOtherDetailPage() {
  const { id } = useParams();
  const org = findOther(id);

  if (!org) {
    return (
      <ContentLayout title="조직을 찾을 수 없습니다">
        <PageStatus
          status="empty"
          emptyTitle="없는 기타 조직입니다"
          emptyAction={
            <Button asChild>
              <Link to="/church/others">기타 조직 목록</Link>
            </Button>
          }
        />
      </ContentLayout>
    );
  }

  return (
    <ContentLayout title={org.name} description={org.description}>
      <p className="text-sm text-muted-foreground">모임장 {org.leader_name}</p>
      <section>
        <h2 className="mb-2 text-lg font-semibold">구성원</h2>
        <ul className="divide-y divide-border border-y border-border">
          {org.members.map((member) => (
            <li key={member.name} className="flex items-baseline justify-between gap-4 py-3 text-sm">
              <p className="font-medium">{member.name}</p>
              <p className="shrink-0 text-muted-foreground">
                {member.role}
                {member.is_leader ? ' · 리더' : ''}
              </p>
            </li>
          ))}
        </ul>
      </section>
      <BackLink to="/church/others" label="목록으로" />
    </ContentLayout>
  );
}
