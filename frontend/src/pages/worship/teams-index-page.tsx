import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { SkeletonStack } from '@/components/ui/skeleton';
import { listWorshipTeams, type WorshipTeam } from '@/lib/api/resources/worship';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; items: WorshipTeam[] };

/**
 * 레일의 '예배'가 닿는 곳.
 *
 * 팀이 하나면 고르는 화면을 보여 줄 이유가 없어 바로 넘긴다. 대부분 한 팀이라
 * 이 화면은 겸직자에게만 보인다.
 */
export function WorshipTeamsIndexPage() {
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

  if (state.kind === 'loading') {
    return (
      <section aria-busy="true">
        <SkeletonStack />
      </section>
    );
  }
  if (state.kind === 'error') {
    return <ErrorState title="팀을 불러오지 못했습니다" description={state.message} />;
  }
  if (state.items.length === 1) {
    return <Navigate to={`/worship/teams/${state.items[0].id}`} replace />;
  }

  return (
    <section className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold">팀 고르기</h1>
      {state.items.length === 0 ? (
        <EmptyState
          title="소속된 찬양팀이 없습니다"
          description="인도자나 관리자에게 팀 등록을 요청해 주세요."
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {state.items.map((team) => (
            <li key={team.id}>
              <Link
                to={`/worship/teams/${team.id}`}
                className="block rounded-lg border border-[var(--worship-item-border)] bg-[var(--worship-item-bg)] px-4 py-4 transition-colors hover:bg-[var(--worship-item-hover-bg)]"
              >
                <span className="font-medium">{team.name}</span>
                {team.description !== null && (
                  <span className="mt-0.5 block text-sm text-muted-foreground">
                    {team.description}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
