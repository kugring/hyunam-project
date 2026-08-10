import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { formatChurchDate, teaser, type Notice } from '@/features/church/content-fixtures';
import { getNotice, listNotices } from '@/lib/api/resources/church-admin';
import { useList } from '@/lib/api/use-list';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ListFilterField, ListFilters } from '@/components/ui/list-filters';
import {
  BackLink,
  ContentLayout,
  DetailMeta,
  PostListItem,
} from '@/pages/church/content-layout';

export function ChurchNoticesListPage() {
  const [q, setQ] = useState('');
  const { status, items, error } = useList(listNotices, []);

  // 서버가 이미 고정글을 앞에 두고 내려주지만, 검색으로 걸러도 순서가 유지되도록 다시 정렬한다.
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = [...items].sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned));
    if (!needle) return list;
    return list.filter(
      (p) => p.title.toLowerCase().includes(needle) || p.content.toLowerCase().includes(needle),
    );
  }, [q, items]);

  return (
    <ContentLayout title="공지" description="교회 소식과 안내를 확인합니다." eyebrow="소식">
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
            placeholder="제목·내용"
            aria-label="공지 검색"
          />
        </ListFilterField>
      </ListFilters>

      <PageStatus
        status={status === 'ready' && filtered.length === 0 ? 'empty' : status}
        errorDescription={error ?? undefined}
        emptyTitle={q === '' ? '등록된 공지가 없습니다' : '검색 결과가 없습니다'}
        emptyDescription={q === '' ? undefined : '다른 키워드로 다시 찾아 보세요.'}
      >
        <ul className="flex flex-col">
          {filtered.map((post) => (
            <li key={post.id}>
              <PostListItem
                to={`/church/notices/${post.id}`}
                title={post.title}
                summary={teaser(post.content)}
                meta={`${post.author_name} · ${formatChurchDate(post.created_at)}`}
                badge={post.is_pinned ? '고정' : undefined}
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
  const [post, setPost] = useState<Notice | null | undefined>(undefined);
  // 본문은 단건 조회로 받고, 앞뒤 글 이동만 목록에서 가져온다. 목록은 커서 페이지라
  // 오래된 공지는 첫 페이지에 없다 — 이웃이 없으면 그 링크만 빠진다.
  const { items: neighbours } = useList(listNotices, []);

  useEffect(() => {
    if (id === undefined) return;
    const controller = new AbortController();
    getNotice(id, controller.signal)
      .then((found) => setPost(found))
      .catch(() => {
        if (!controller.signal.aborted) setPost(null);
      });
    return () => controller.abort();
  }, [id]);

  const index = neighbours.findIndex((p) => p.id === id);
  const prev = index > 0 ? neighbours[index - 1] : undefined;
  const next = index >= 0 && index < neighbours.length - 1 ? neighbours[index + 1] : undefined;

  if (post === undefined) {
    return (
      <ContentLayout title="공지" eyebrow="소식">
        <PageStatus status="loading" />
      </ContentLayout>
    );
  }

  if (!post) {
    return (
      <ContentLayout title="공지를 찾을 수 없습니다" eyebrow="소식">
        <PageStatus
          status="empty"
          emptyTitle="없는 공지입니다"
          emptyDescription="목록에서 다시 선택해 주세요."
          emptyAction={
            <Button asChild variant="cta">
              <Link to="/church/notices">공지 목록</Link>
            </Button>
          }
        />
      </ContentLayout>
    );
  }

  return (
    <ContentLayout title={post.title} eyebrow="소식">
      <div className="flex max-w-3xl flex-col gap-8">
        <DetailMeta author={post.author_name} dateLabel={formatChurchDate(post.created_at)} />
        <article className="whitespace-pre-wrap text-base leading-[1.75] text-foreground lg:text-md">
          {post.content}
        </article>
        {/*
          첨부 파일 표시를 뺐다. `NoticeDto`에 첨부가 없다 — 공지는 본문만 갖는다.
          첨부가 필요하면 자료실(`ResourceFile`)이 그 역할이고, 공지에 붙이려면
          모델부터 정해야 한다. fixture에만 있던 열이라 실 서버에서는 늘 비었다.
        */}
        <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-6 text-sm">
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
      </div>
    </ContentLayout>
  );
}
