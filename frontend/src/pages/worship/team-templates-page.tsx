import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { SkeletonStack } from '@/components/ui/skeleton';
import {
  listSetListTemplates,
  type SetListTemplate,
} from '@/lib/api/resources/worship';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; items: SetListTemplate[] };

/**
 * 콘티 템플릿 — `praise_id`가 NULL인 콘티다.
 *
 * 가져오기는 **깊은 복사**다. 참조로 이으면 템플릿을 고칠 때 지난 예배 콘티가 같이 바뀐다.
 * 그래서 화면에서도 "가져오기"라 부르고 "연결"이라 부르지 않는다(재설계 D-4).
 */
export function WorshipTeamTemplatesPage() {
  const { teamId = '' } = useParams();
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    listSetListTemplates(teamId, { signal: controller.signal })
      .then((response) => setState({ kind: 'ready', items: response.data.items }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          kind: 'error',
          message: error instanceof Error ? error.message : '불러오지 못했습니다.',
        });
      });
    return () => controller.abort();
  }, [teamId]);

  if (state.kind === 'loading') {
    return (
      <section aria-busy="true">
        <SkeletonStack />
      </section>
    );
  }
  if (state.kind === 'error') {
    return <ErrorState title="템플릿을 불러오지 못했습니다" description={state.message} />;
  }

  return (
    <section className="flex flex-col gap-5">
      <header>
        <Link to={`/worship/teams/${teamId}`} className="text-sm text-muted-foreground hover:underline">
          ← 팀
        </Link>
        <h1 className="mt-1 text-2xl font-bold">콘티 템플릿</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          예배에 붙이지 않은 콘티입니다. 가져오면 곡·멘트·구조가 통째로 복사되고, 이후 수정은
          템플릿에 영향을 주지 않습니다.
        </p>
      </header>

      {state.items.length === 0 ? (
        <EmptyState
          title="저장된 템플릿이 없습니다"
          description="콘티 편집에서 '템플릿으로 저장'하면 여기에 쌓입니다."
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {state.items.map((template) => (
            <li
              key={template.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--worship-item-border)] bg-[var(--worship-item-bg)] px-4 py-3"
            >
              <div>
                <p className="font-medium">{template.title}</p>
                {template.note !== null && (
                  <p className="mt-0.5 text-sm text-muted-foreground">{template.note}</p>
                )}
              </div>
              <Button
                type="button"
                size="md"
                variant="outline"
                onClick={() =>
                  toast.message('가져올 예배를 고르는 단계는 콘티 편집 연동에서 잇습니다.')
                }
              >
                가져오기
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
