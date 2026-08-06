import { Link } from 'react-router-dom';
import { MANAGE_AUDIT, MANAGE_USERS } from '@/church/manage-fixtures';
import { ManagePageHeader } from '@/pages/church/manage/manage-page-header';

const LINKS = [
  { to: '/church/manage/users', label: '사용자', count: MANAGE_USERS.length },
  { to: '/church/manage/notices', label: '공지', count: 2 },
  { to: '/church/manage/media', label: '미디어', count: 2 },
  { to: '/church/manage/departments', label: '부서', count: 2 },
  { to: '/church/manage/audit', label: '감사', count: MANAGE_AUDIT.length },
] as const;

export function ManageDashboardPage() {
  const activeUsers = MANAGE_USERS.filter((u) => u.deleted_at === null).length;

  return (
    <div className="flex flex-col gap-6">
      <ManagePageHeader
        title="관리자 대시보드"
        description="교회 사용자·콘텐츠·조직 관리 진입점입니다(fixture)."
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-lg border border-border p-4">
          <p className="text-sm text-muted-foreground">활성 사용자</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">{activeUsers}</p>
        </div>
        <div className="rounded-lg border border-border p-4">
          <p className="text-sm text-muted-foreground">보관 사용자</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">
            {MANAGE_USERS.length - activeUsers}
          </p>
        </div>
        <div className="rounded-lg border border-border p-4">
          <p className="text-sm text-muted-foreground">최근 감사</p>
          <p className="mt-1 text-sm font-medium">{MANAGE_AUDIT[0]?.action}</p>
        </div>
      </div>
      <section>
        <h2 className="mb-2 text-lg font-semibold">바로가기</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {LINKS.map((item) => (
            <li key={item.to}>
              <Link
                to={item.to}
                className="flex items-center justify-between rounded-lg border border-border px-4 py-3 text-sm hover:bg-muted/40"
              >
                <span className="font-medium">{item.label}</span>
                <span className="text-muted-foreground">{item.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
