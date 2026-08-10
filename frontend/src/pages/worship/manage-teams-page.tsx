import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { FormDialog } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { SkeletonStack } from '@/components/ui/skeleton';
import {
  createWorshipTeam,
  deleteWorshipTeam,
  listWorshipTeams,
  type WorshipTeam,
} from '@/lib/api/resources/worship';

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
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<WorshipTeam | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((n) => n + 1);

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
  }, [reloadKey]);

  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">찬양팀 관리</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            성가대를 포함합니다. 팀을 지워도 지난 예배·콘티 기록은 남습니다.
          </p>
        </div>
        <Button type="button" size="md" onClick={() => setCreating(true)}>
          팀 추가
        </Button>
      </header>

      <CreateTeamDialog open={creating} onOpenChange={setCreating} onCreated={reload} />

      {/* 팀 삭제는 예배·콘티가 매달린 조직을 접는 일이라 한 번 더 묻는다. */}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        title={`'${removing?.name ?? ''}'을(를) 보관할까요?`}
        description="지난 예배·콘티 기록은 남습니다. 필요하면 다시 되살릴 수 있습니다."
        confirmLabel="보관"
        onConfirm={async () => {
          if (removing === null) return;
          await deleteWorshipTeam(removing.id);
          toast.success(`'${removing.name}'을(를) 보관했습니다.`);
          setRemoving(null);
          reload();
        }}
      />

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
                  onClick={() => setRemoving(team)}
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

function CreateTeamDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (open) {
      setName('');
      setDescription('');
    }
  }, [open]);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="찬양팀 추가"
      description="성가대도 같은 곳에서 만듭니다. 세션 역할은 만든 뒤 팀 설정에서 정합니다."
      submitLabel="추가"
      onSubmit={async () => {
        const value = name.trim();
        if (value === '') throw new Error('팀 이름을 입력해 주세요.');
        await createWorshipTeam({
          name: value,
          description: description.trim() === '' ? null : description.trim(),
        });
        toast.success(`'${value}'을(를) 추가했습니다.`);
        onOpenChange(false);
        onCreated();
      }}
    >
      <div className="flex flex-col gap-4">
        <div>
          <label htmlFor="team-name" className="mb-1 block text-sm font-medium">
            팀 이름
          </label>
          <Input
            id="team-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="예: 청년부 찬양팀"
            autoFocus
          />
        </div>
        <div>
          <label htmlFor="team-description" className="mb-1 block text-sm font-medium">
            설명 <span className="font-normal text-muted-foreground">(선택)</span>
          </label>
          <Input
            id="team-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="예: 주일 3부 예배"
          />
        </div>
      </div>
    </FormDialog>
  );
}
