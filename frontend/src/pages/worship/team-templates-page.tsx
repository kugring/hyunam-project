import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { FormDialog } from '@/components/ui/form-dialog';
import { SkeletonStack } from '@/components/ui/skeleton';
import { daysUntil, formatDDay, formatSeoulDateTime } from '@/features/worship/d-day';
import {
  copySetList,
  listPraises,
  listSetListTemplates,
  type Praise,
  type SetListTemplate,
} from '@/lib/api/resources/worship';
import { cn } from '@/lib/utils';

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
  const [importing, setImporting] = useState<SetListTemplate | null>(null);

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
                onClick={() => setImporting(template)}
              >
                가져오기
              </Button>
            </li>
          ))}
        </ul>
      )}

      <ImportTemplateDialog
        template={importing}
        teamId={teamId}
        onClose={() => setImporting(null)}
      />
    </section>
  );
}

/**
 * 어느 예배로 가져갈지 고른다.
 *
 * 이 단계가 없으면 템플릿은 볼 수만 있는 목록이다. 복사본이 어디에 붙을지 정해야
 * `praise_id`를 채울 수 있고, 그게 비면 템플릿이 하나 더 생길 뿐이다.
 *
 * 예배 1개당 콘티 1개라(재설계 D-5) 이미 콘티가 있는 예배는 서버가 거절한다.
 * 목록 응답에 콘티 유무가 없어 여기서 미리 걸러내지 못하고 오류를 그대로 보여 준다 —
 * 예배마다 콘티를 따로 물으면 목록 하나에 N번을 부르게 된다.
 */
function ImportTemplateDialog({
  template,
  teamId,
  onClose,
}: {
  template: SetListTemplate | null;
  teamId: string;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [praises, setPraises] = useState<Praise[]>([]);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    if (template === null) return;
    const controller = new AbortController();
    setSelected(null);
    const now = new Date();
    listPraises(teamId, { signal: controller.signal })
      .then((response) =>
        // 지난 예배에 콘티를 새로 붙일 일은 없다.
        setPraises(
          response.data.items
            .filter((praise) => daysUntil(praise.scheduled_at, now) >= 0)
            .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at)),
        ),
      )
      .catch(() => setPraises([]));
    return () => controller.abort();
  }, [template, teamId]);

  if (template === null) return null;

  return (
    <FormDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`'${template.title}' 가져오기`}
      description="곡·멘트·구조가 통째로 복사됩니다. 이후 수정은 템플릿에 영향을 주지 않습니다."
      submitLabel="가져오기"
      onSubmit={async () => {
        if (selected === null) throw new Error('가져올 예배를 골라 주세요.');
        const copied = await copySetList(template.id, { praise_id: selected });
        toast.success('콘티를 가져왔습니다.');
        onClose();
        navigate(`/worship/teams/${teamId}/praises/${selected}/setlist`, {
          state: { setListId: copied.data.id },
        });
      }}
    >
      {praises.length === 0 ? (
        <EmptyState
          title="가져갈 예배가 없습니다"
          description="팀 홈에서 예배를 먼저 만들어 주세요."
        />
      ) : (
        // radiogroup/radio role은 방향키·roving tabindex가 따라오지 않아
        // 안내와 조작이 어긋난다. 목록은 목록으로 두고 선택은 aria-pressed로.
        <ul className="flex flex-col gap-2" aria-label="가져갈 예배">
          {praises.map((praise) => (
            <li key={praise.id}>
              <button
                type="button"
                aria-pressed={selected === praise.id}
                onClick={() => setSelected(praise.id)}
                className={cn(
                  'flex w-full flex-wrap items-baseline gap-x-3 gap-y-1 rounded-lg border px-4 py-3 text-left',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  selected === praise.id
                    ? 'border-primary bg-primary/10'
                    : 'border-[var(--worship-item-border)] bg-[var(--worship-item-bg)]',
                )}
              >
                <span className="font-medium">{formatSeoulDateTime(praise.scheduled_at)}</span>
                <span>{praise.title}</span>
                <span className="tabular-nums text-muted-foreground">
                  {formatDDay(daysUntil(praise.scheduled_at, new Date()))}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </FormDialog>
  );
}
