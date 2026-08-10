import { useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  COMMUNITY_POSTS,
  findCommunityPost,
  formatChurchDate,
  teaser,
} from '@/features/church/content-fixtures';
import { PageStatus } from '@/components/feedback/page-status';
import {
  archiveCommunityPost,
  createCommunityPost,
  isLive,
  updateCommunityPost,
} from '@/lib/api/resources/church-admin';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { ListFilterField, ListFilters } from '@/components/ui/list-filters';
import { Textarea } from '@/components/ui/textarea';
import {
  BackLink,
  ContentLayout,
  DetailMeta,
  PostListItem,
} from '@/pages/church/content-layout';

const formSchema = z.object({
  title: z.string().trim().min(1, '제목을 입력해 주세요.').max(80),
  content: z.string().trim().min(1, '내용을 입력해 주세요.').max(4000),
});

type FormValues = z.infer<typeof formSchema>;

export function ChurchCommunityListPage() {
  const [q, setQ] = useState('');
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return COMMUNITY_POSTS;
    return COMMUNITY_POSTS.filter(
      (p) => p.title.toLowerCase().includes(needle) || p.content.toLowerCase().includes(needle),
    );
  }, [q]);

  return (
    <ContentLayout
      title="자유게시판"
      description="성도 소통 게시판입니다. 작성·수정은 로그인 후 이용합니다(P7)."
      actions={
        <Button asChild>
          <Link to="/church/community/write">글 작성</Link>
        </Button>
      }
    >
      <ListFilters>
        <ListFilterField label="검색">
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="제목·내용"
            aria-label="자유게시판 검색"
          />
        </ListFilterField>
      </ListFilters>

      <PageStatus
        status={filtered.length === 0 ? 'empty' : 'ready'}
        emptyTitle="글이 없습니다"
        emptyDescription="첫 글을 남겨 보세요."
      >
        <ul className="flex flex-col">
          {filtered.map((post) => (
            <li key={post.id}>
              <PostListItem
                to={`/church/community/${post.id}`}
                title={post.title}
                summary={teaser(post.content)}
                meta={`${post.author} · ${formatChurchDate(post.created_at)}`}
              />
            </li>
          ))}
        </ul>
      </PageStatus>
    </ContentLayout>
  );
}

export function ChurchCommunityDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [removing, setRemoving] = useState(false);
  const post = findCommunityPost(id);

  if (!post) {
    return (
      <ContentLayout title="글을 찾을 수 없습니다">
        <PageStatus
          status="empty"
          emptyTitle="없는 게시글입니다"
          emptyAction={
            <Button asChild>
              <Link to="/church/community">목록</Link>
            </Button>
          }
        />
      </ContentLayout>
    );
  }

  return (
    <ContentLayout title={post.title} eyebrow="소식">
      <div className="flex max-w-3xl flex-col gap-8">
        <DetailMeta author={post.author} dateLabel={formatChurchDate(post.created_at)} />
        <article className="whitespace-pre-wrap text-base leading-[1.75] lg:text-md">{post.content}</article>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to={`/church/community/${post.id}/edit`}>수정</Link>
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setRemoving(true)}>
            삭제
          </Button>
        </div>
        {!isLive() && (
          <p className="text-sm text-muted-foreground">
            예시 데이터입니다. 삭제는 서버에 연결해야 처리됩니다.
          </p>
        )}
        <BackLink to="/church/community" label="목록으로" />
      </div>

      {/* 공개 셸이라 관리 화면의 '보관' 대신 '삭제'를 쓴다.
          실제로는 소프트 삭제이므로 복구 가능하다는 안내는 softDelete 문구가 맡는다. */}
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        title="글을 삭제할까요?"
        target={post.title}
        description="삭제하면 목록에서 보이지 않습니다."
        intent="destructive"
        softDelete
        confirmLabel="삭제"
        onConfirm={async () => {
          try {
            // 낙관적 갱신 금지 — 서버가 받아들인 뒤에만 화면을 떠난다.
            await archiveCommunityPost(post.id);
            toast.success('글을 삭제했습니다.');
            navigate('/church/community');
          } catch (error) {
            toast.error(error instanceof Error ? error.message : '삭제하지 못했습니다.');
          }
        }}
      />
    </ContentLayout>
  );
}

function CommunityForm({
  mode,
  defaultValues,
  postId,
}: {
  mode: 'write' | 'edit';
  defaultValues: FormValues;
  postId?: string;
}) {
  const navigate = useNavigate();
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
  });

  return (
    <ContentLayout
      title={mode === 'write' ? '자유게시판 작성' : '자유게시판 수정'}
      description={
        isLive() ? undefined : '목록은 예시 데이터입니다. 글은 서버에 연결해야 등록됩니다.'
      }
    >
      <Form {...form}>
        <form
          className="flex max-w-2xl flex-col gap-4"
          onSubmit={form.handleSubmit(async (values) => {
            try {
              if (mode === 'write') {
                const created = await createCommunityPost(values);
                toast.success('글을 등록했습니다.');
                navigate(`/church/community/${created.data.id}`);
              } else {
                await updateCommunityPost(postId!, values);
                toast.success('글을 수정했습니다.');
                navigate(`/church/community/${postId}`);
              }
            } catch (error) {
              // 실패했는데 이동하면 쓴 글이 사라진다. 폼에 그대로 남겨 둔다.
              toast.error(error instanceof Error ? error.message : '저장하지 못했습니다.');
            }
          })}
        >
          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>제목</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="content"
            render={({ field }) => (
              <FormItem>
                <FormLabel>내용</FormLabel>
                <FormControl>
                  <Textarea rows={10} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="flex gap-2">
            {/* POST는 두 번 누르면 글이 두 개 생긴다. 응답이 올 때까지 잠근다. */}
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {mode === 'write' ? '등록' : '저장'}
            </Button>
            <Button type="button" variant="outline" onClick={() => navigate(-1)}>
              취소
            </Button>
          </div>
        </form>
      </Form>
    </ContentLayout>
  );
}

export function ChurchCommunityWritePage() {
  return <CommunityForm mode="write" defaultValues={{ title: '', content: '' }} />;
}

export function ChurchCommunityEditPage() {
  const { id } = useParams();
  const post = findCommunityPost(id);

  if (!post) {
    return (
      <ContentLayout title="수정할 글이 없습니다">
        <PageStatus
          status="empty"
          emptyTitle="없는 게시글입니다"
          emptyAction={
            <Button asChild>
              <Link to="/church/community">목록</Link>
            </Button>
          }
        />
      </ContentLayout>
    );
  }

  return (
    <CommunityForm
      mode="edit"
      postId={post.id}
      defaultValues={{ title: post.title, content: post.content }}
    />
  );
}
