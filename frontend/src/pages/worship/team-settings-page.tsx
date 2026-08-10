import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Input } from '@/components/ui/input';
import { SkeletonStack } from '@/components/ui/skeleton';
import {
  addSessionRole,
  deleteSessionRole,
  getWorshipTeam,
  listSessionRoles,
  listWorshipTeamMembers,
  removeTeamMember,
  type SessionRole,
  type WorshipTeam,
  type WorshipTeamMember,
} from '@/lib/api/resources/worship';
import { cn } from '@/lib/utils';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | {
      kind: 'ready';
      team: WorshipTeam;
      roles: SessionRole[];
      members: WorshipTeamMember[];
    };

const CATEGORY_LABEL: Record<string, string> = {
  LEAD: '인도',
  VOCAL: '보컬',
  INSTRUMENT: '악기',
  TECH: '음향·영상',
  OTHER: '기타',
};

/**
 * 팀 설정 — 세션 역할과 구성원.
 *
 * 역할은 팀마다 다르다. 성가대에 '일렉'이 없고 밴드에 '콰이어'가 없다.
 * 그래서 고정 enum이 아니라 팀 소유 목록이고, 여기서 팀이 직접 늘리고 줄인다(재설계 D-6).
 */
export function WorshipTeamSettingsPage() {
  const { teamId = '' } = useParams();
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [newRole, setNewRole] = useState('');
  const [newCategory, setNewCategory] = useState('INSTRUMENT');
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((n) => n + 1);

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;

    Promise.all([
      getWorshipTeam(teamId, { signal }),
      listSessionRoles(teamId, { signal }),
      listWorshipTeamMembers(teamId, { signal }),
    ])
      .then(([team, roles, members]) =>
        setState({
          kind: 'ready',
          team: team.data,
          roles: roles.data.items,
          members: members.data.items,
        }),
      )
      .catch((error: unknown) => {
        if (signal.aborted) return;
        setState({
          kind: 'error',
          message: error instanceof Error ? error.message : '불러오지 못했습니다.',
        });
      });

    return () => controller.abort();
  }, [teamId, reloadKey]);

  if (state.kind === 'loading') {
    return (
      <section aria-busy="true">
        <SkeletonStack />
      </section>
    );
  }
  if (state.kind === 'error') {
    return <ErrorState title="팀 설정을 불러오지 못했습니다" description={state.message} />;
  }

  const { team, roles, members } = state;

  return (
    <section className="flex flex-col gap-6">
      <header>
        <Link
          to={`/worship/teams/${teamId}`}
          className="text-sm text-muted-foreground hover:underline"
        >
          ← {team.name}
        </Link>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">팀 설정</h1>
          {/* 팀 자체를 만들고 접는 건 조직 관리 권한이라 한 단계 위다 */}
          <Button asChild size="sm" variant="ghost">
            <Link to="/worship/manage/teams">찬양팀 관리</Link>
          </Button>
        </div>
      </header>

      <section>
        <h2 className="mb-1 text-base font-semibold">세션 역할</h2>
        <p className="mb-3 text-sm text-muted-foreground">
          편성표의 행이 됩니다. 쓰지 않는 역할을 지워도 지난 편성 기록은 남습니다.
        </p>

        <form
          className="mb-3 flex flex-wrap items-end gap-2"
          onSubmit={async (event) => {
            event.preventDefault();
            const name = newRole.trim();
            if (name === '') return;
            try {
              await addSessionRole(teamId, { name, category: newCategory });
              toast.success(`'${name}'을(를) 추가했습니다.`);
              setNewRole('');
              reload();
            } catch (error) {
              toast.error(error instanceof Error ? error.message : '추가하지 못했습니다.');
            }
          }}
        >
          <div className="flex-1 min-w-48">
            <label htmlFor="new-session-role" className="mb-1 block text-sm">
              역할 이름
            </label>
            <Input
              id="new-session-role"
              value={newRole}
              onChange={(event) => setNewRole(event.target.value)}
              placeholder="예: 서브 건반"
            />
          </div>
          <div className="min-w-32">
            <label htmlFor="new-session-category" className="mb-1 block text-sm">
              분류
            </label>
            {/* 5개짜리 분류에는 native select가 낫다 — 태블릿에서 OS 피커가 뜨고
                접근성도 따로 만들 게 없다. */}
            <select
              id="new-session-category"
              value={newCategory}
              onChange={(event) => setNewCategory(event.target.value)}
              className={cn(
                'h-10 w-full rounded-md border border-input bg-background px-3 text-sm',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              )}
            >
              {Object.entries(CATEGORY_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" size="md" disabled={newRole.trim() === ''}>
            추가
          </Button>
        </form>

        {roles.length === 0 ? (
          <EmptyState
            title="역할이 없습니다"
            description="역할을 먼저 만들어야 편성표에 행이 생깁니다."
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {roles.map((role) => (
              <li
                key={role.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--worship-item-border)] bg-[var(--worship-item-bg)] px-4 py-3"
              >
                <span className="flex items-baseline gap-2">
                  <span className="tabular-nums text-muted-foreground">{role.sort_order}.</span>
                  <span className="font-medium">{role.name}</span>
                  <Badge variant="info">{CATEGORY_LABEL[role.category] ?? role.category}</Badge>
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    try {
                      await deleteSessionRole(teamId, role.id);
                      toast.success(`'${role.name}'을(를) 뺐습니다.`);
                      reload();
                    } catch (error) {
                      toast.error(error instanceof Error ? error.message : '빼지 못했습니다.');
                    }
                  }}
                >
                  삭제
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-1 text-base font-semibold">구성원 {members.length}명</h2>
        <p className="mb-3 text-sm text-muted-foreground">
          기본 역할은 편성할 때 먼저 제안되는 자리일 뿐이고, 다른 자리에 넣어도 막지 않습니다.
        </p>
        <ul className="flex flex-col gap-2">
          {members.map((member) => (
            <li
              key={member.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--worship-item-border)] bg-[var(--worship-item-bg)] px-4 py-3"
            >
              <span className="flex flex-wrap items-baseline gap-2">
                <span className="font-medium">{member.user_name ?? '(이름 없음)'}</span>
                <span className="text-sm text-muted-foreground">
                  {member.default_session_role ?? '기본 역할 없음'}
                </span>
                {member.is_leader && <Badge variant="brand">인도자</Badge>}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={async () => {
                  try {
                    await removeTeamMember(teamId, member.id);
                    toast.success(`${member.user_name ?? '구성원'}을(를) 뺐습니다.`);
                    reload();
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : '빼지 못했습니다.');
                  }
                }}
              >
                제외
              </Button>
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}
