import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { findPost, formatChurchDate, NOTICE_POSTS } from '@/church/content-fixtures';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ListFilterField, ListFilters } from '@/components/ui/list-filters';
import { BackLink, ContentLayout, DetailMeta, PostListItem } from '@/pages/church/content-layout';

export function ChurchNoticesListPage() {
  const [q, setQ] = useState('');
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = [...NOTICE_POSTS].sort((a, b) => Number(b.pinned) - Number(a.pinned));
    if (!needle) return list;
    return list.filter(
      (p) => p.title.toLowerCase().includes(needle) || p.summary.toLowerCase().includes(needle),
    );
  }, [q]);

  return (
    <ContentLayout title="공지" description="교회 소식과 안내를 확인합니다.">
      <ListFilters
        actions={
          <Button type="button" variant="outline" size="sm" onClick={() => setQ('')}>
            초기화
          </Button>
        }
      >
        <ListFilterField label="검색">
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="제목·요약"
            aria-label="공지 검색"
          />
        </ListFilterField>
      </ListFilters>

      <PageStatus
        status={filtered.length === 0 ? 'empty' : 'ready'}
        emptyTitle="검색 결과가 없습니다"
        emptyDescription="다른 키워드로 다시 찾아 보세요."
      >
        <ul className="flex flex-col gap-2">
          {filtered.map((post) => (
            <li key={post.id}>
              <PostListItem
                to={`/church/notices/${post.id}`}
                title={post.title}
                summary={post.summary}
                meta={`${post.author} · ${formatChurchDate(post.published_at)}`}
                badge={post.pinned ? '고정' : undefined}
              />
            </li>
          ))}
        </ul>
      </PageStatus>
    </ContentLayout>
  );
}

export function ChurchNoticeDetailPage() {
  const { id } = useParams();
  const post = findPost(NOTICE_POSTS, id);
  const index = NOTICE_POSTS.findIndex((p) => p.id === id);
  const prev = index > 0 ? NOTICE_POSTS[index - 1] : undefined;
  const next = index >= 0 && index < NOTICE_POSTS.length - 1 ? NOTICE_POSTS[index + 1] : undefined;

  if (!post) {
    return (
      <ContentLayout title="공지를 찾을 수 없습니다">
        <PageStatus
          status="empty"
          emptyTitle="없는 공지입니다"
          emptyDescription="목록에서 다시 선택해 주세요."
          emptyAction={
            <Button asChild>
              <Link to="/church/notices">공지 목록</Link>
            </Button>
          }
        />
      </ContentLayout>
    );
  }

  return (
    <ContentLayout title={post.title}>
      <DetailMeta author={post.author} dateLabel={formatChurchDate(post.published_at)} />
      <p className="text-muted-foreground">{post.summary}</p>
      <article className="max-w-3xl whitespace-pre-wrap leading-relaxed">{post.body}</article>
      {post.attachment_name ? (
        <p className="rounded-lg border border-border px-4 py-3 text-sm">
          첨부: <span className="font-medium">{post.attachment_name}</span>
          <span className="ml-2 text-muted-foreground">(다운로드는 P7 연동)</span>
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3 border-t border-border pt-4 text-sm">
        {prev ? (
          <Link to={`/church/notices/${prev.id}`} className="text-primary underline-offset-4 hover:underline">
            이전: {prev.title}
          </Link>
        ) : null}
        {next ? (
          <Link to={`/church/notices/${next.id}`} className="text-primary underline-offset-4 hover:underline">
            다음: {next.title}
          </Link>
        ) : null}
      </div>
      <BackLink to="/church/notices" label="목록으로" />
    </ContentLayout>
  );
}
