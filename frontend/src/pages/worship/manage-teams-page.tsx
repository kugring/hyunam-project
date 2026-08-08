import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { SkeletonStack } from '@/components/ui/skeleton';
import { listWorshipTeams, type WorshipTeam } from '@/lib/api/resources/worship';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; items: WorshipTeam[] };

/**
 * 찬양팀 관리 — `ORG_MANAGE` 권한자가 팀 자체를 만들고 지운다.
 *
 * 성가대도 여기서 관리한다. 재설계에서 찬양팀·성가대를 한 모델로 합쳤고
 * 화면도 나누지 않는다(재설계 D-1).
 */
export function WorshipManageTeamsPage() {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    listWorshipTeams({ signal: controller.signal })
      .then((response) => setState({ kind: 'ready', items: response.data.items }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          kind: 'error',
          message: error instanceof Error ? error.message : '불러오지 못했습니다.',
        });
      });
    return () => controller.abort();
  }, []);

  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">찬양팀 관리</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            성가대를 포함합니다. 팀을 지워도 지난 예배·콘티 기록은 남습니다.
          </p>
        </div>
        <Button
          type="button"
          size="md"
          onClick={() => toast.message('팀 생성은 조직 관리 쓰기 연동에서 잇습니다.')}
        >
          팀 추가
        </Button>
      </header>

      {state.kind === 'loading' && <SkeletonStack />}
      {state.kind === 'error' && (
        <ErrorState title="팀을 불러오지 못했습니다" description={state.message} />
      )}
      {state.kind === 'ready' &&
        (state.items.length === 0 ? (
          <EmptyState title="팀이 없습니다" description="팀을 추가하면 여기에 나타납니다." />
        ) : (
          <ul className="flex flex-col gap-2">
            {state.items.map((team) => (
              <li
                key={team.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--worship-item-border)] bg-[var(--worship-item-bg)] px-4 py-3"
              >
                <div>
                  <Link
                    to={`/worship/teams/${team.id}`}
                    className="font-medium underline-offset-2 hover:underline"
                  >
                    {team.name}
                  </Link>
                  {team.description !== null && (
                    <p className="mt-0.5 text-sm text-muted-foreground">{team.description}</p>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => toast.message(`'${team.name}' 삭제는 쓰기 연동에서 잇습니다.`)}
                >
                  삭제
                </Button>
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}
