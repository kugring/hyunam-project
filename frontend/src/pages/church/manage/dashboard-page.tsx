import { Link } from 'react-router-dom';
import { MANAGE_AUDIT, MANAGE_USERS } from '@/features/church/manage-fixtures';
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
    <div className="flex flex-col gap-8">
      <ManagePageHeader
        title="교회 관리"
        description="사용자·콘텐츠·조직 상태를 바로 확인합니다."
      />
      <dl className="grid gap-6 border-y border-border py-5 sm:grid-cols-3">
        <div>
          <dt className="text-sm text-muted-foreground">활성 사용자</dt>
          <dd className="mt-1 text-3xl font-semibold tabular-nums tracking-tight">{activeUsers}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">보관 사용자</dt>
          <dd className="mt-1 text-3xl font-semibold tabular-nums tracking-tight">
            {MANAGE_USERS.length - activeUsers}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">최근 감사</dt>
          <dd className="mt-2 text-sm font-medium">{MANAGE_AUDIT[0]?.action ?? '—'}</dd>
        </div>
      </dl>
      <section>
        <h2 className="mb-1 text-sm font-medium text-muted-foreground">바로가기</h2>
        <ul className="divide-y divide-border border-y border-border">
          {LINKS.map((item) => (
            <li key={item.to}>
              <Link
                to={item.to}
                className="flex items-center justify-between py-3 text-sm transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)] hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
              >
                <span className="font-medium">{item.label}</span>
                <span className="tabular-nums text-muted-foreground">{item.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
