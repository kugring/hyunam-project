import { Link } from 'react-router-dom';
import { ABOUT_INTRO, NOTICE_POSTS, formatChurchDate } from '@/church/content-fixtures';
import { ContentLayout } from '@/pages/church/content-layout';
import { Button } from '@/components/ui/button';

const SHORTCUTS = [
  { to: '/church/about', label: '교회 소개' },
  { to: '/church/notices', label: '공지' },
  { to: '/church/bulletins', label: '주보' },
  { to: '/church/sermons', label: '설교' },
  { to: '/church/galleries', label: '갤러리' },
  { to: '/church/resources', label: '자료실' },
] as const;

export function ChurchHomePage() {
  const latest = NOTICE_POSTS.slice(0, 3);

  return (
    <ContentLayout title="현암교회" description={ABOUT_INTRO.lead}>
      <section className="rounded-xl border border-border bg-card p-5 lg:p-7">
        <h2 className="text-lg font-semibold">환영합니다</h2>
        <p className="mt-2 max-w-3xl text-muted-foreground">{ABOUT_INTRO.body}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/church/about">소개 보기</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/church/about/services">예배 안내</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/church/about/location">오시는 길</Link>
          </Button>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">바로가기</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {SHORTCUTS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="rounded-lg border border-border px-4 py-3 text-sm font-medium transition-colors hover:bg-muted/40"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">최근 공지</h2>
          <Link to="/church/notices" className="text-sm text-primary underline-offset-4 hover:underline">
            전체 보기
          </Link>
        </div>
        <ul className="flex flex-col gap-2">
          {latest.map((post) => (
            <li key={post.id}>
              <Link
                to={`/church/notices/${post.id}`}
                className="flex flex-col gap-1 rounded-lg border border-border px-4 py-3 hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="font-medium">{post.title}</span>
                <span className="text-xs text-muted-foreground">{formatChurchDate(post.published_at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </ContentLayout>
  );
}
