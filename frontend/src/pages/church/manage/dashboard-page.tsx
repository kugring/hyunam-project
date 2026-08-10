import { Link } from 'react-router-dom';
import { MANAGE_AUDIT } from '@/features/church/manage-fixtures';
import {
  listDepartments,
  listMedia,
  listNotices,
  listUsers,
} from '@/lib/api/resources/church-admin';
import { useList } from '@/lib/api/use-list';
import { ManagePageHeader } from '@/pages/church/manage/manage-page-header';

/**
 * 교회 관리 첫 화면.
 *
 * 숫자는 전부 실제로 센다. 전에는 공지·미디어·부서가 `count: 2`로 박혀 있었는데,
 * **대시보드의 숫자가 틀리면 대시보드를 안 보게 된다** — 확인하러 왔다가 다시
 * 목록으로 들어가 세야 하면 이 화면은 링크 모음일 뿐이다.
 *
 * 감사 로그만 아직 fixture다. 백엔드에 조회 API가 없어서 화면에 그렇게 적어 둔다.
 */
export function ManageDashboardPage() {
  const users = useList((signal) => listUsers('ALL', signal), []);
  const notices = useList(listNotices, []);
  const media = useList(listMedia, []);
  const departments = useList(listDepartments, []);

  const activeUsers = users.items.filter((user) => user.deleted_at === null).length;
  const archivedUsers = users.items.length - activeUsers;

  const links = [
    { to: '/church/manage/users', label: '사용자', count: users.items.length },
    { to: '/church/manage/notices', label: '공지', count: notices.items.length },
    { to: '/church/manage/media', label: '미디어', count: media.items.length },
    { to: '/church/manage/departments', label: '부서', count: departments.items.length },
    { to: '/church/manage/audit', label: '감사', count: MANAGE_AUDIT.length },
  ];

  return (
    <div className="flex flex-col gap-8">
      <ManagePageHeader
        title="교회 관리"
        description="사용자·콘텐츠·조직 상태를 바로 확인합니다."
      />

      <dl className="grid gap-6 sm:grid-cols-3">
        <div>
          <dt className="text-sm text-muted-foreground">활성 사용자</dt>
          <dd className="mt-1 text-3xl font-semibold tabular-nums tracking-tight">
            {activeUsers}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">보관 사용자</dt>
          <dd className="mt-1 text-3xl font-semibold tabular-nums tracking-tight">
            {archivedUsers}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">최근 감사</dt>
          <dd className="mt-2 text-sm font-medium">{MANAGE_AUDIT[0]?.action ?? '—'}</dd>
        </div>
      </dl>

      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {links.map((link) => (
          <li key={link.to}>
            <Link
              to={link.to}
              className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3 transition-colors hover:bg-accent"
            >
              <span className="font-medium">{link.label}</span>
              <span className="tabular-nums text-muted-foreground">{link.count}</span>
            </Link>
          </li>
        ))}
      </ul>

      <p className="text-sm text-muted-foreground">
        감사 로그는 예시 데이터입니다. 조회 API가 생기면 함께 연결합니다.
      </p>
    </div>
  );
}
