import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ErrorState } from '@/components/ui/error-state';
import { FormDialog } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { SkeletonStack } from '@/components/ui/skeleton';
import { Field, FieldRow } from '@/components/worship/field';
import { ManagePageHeader } from '@/pages/church/manage/manage-page-header';
import {
  archivePosition,
  createPosition,
  isLive,
  listPositions,
  type ChurchPosition,
} from '@/lib/api/resources/church-admin';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; items: ChurchPosition[] };

/**
 * 직책 관리.
 *
 * 직책은 **권한의 바닥**이다 — `authority_level`이 조직 자료 열람 예외(90+)와 사용자
 * 삭제·복원(100)을 가른다. 그래서 레벨은 정렬 순서가 아니라 그 자체가 규칙이고,
 * 화면에서도 숫자를 그냥 두지 않고 무엇이 걸리는지 함께 말한다.
 */
export function ManagePositionsPage() {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<ChurchPosition | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    listPositions({ signal: controller.signal })
      .then((response) =>
        setState({
          kind: 'ready',
          items: [...response.data.items].sort((a, b) => a.display_order - b.display_order),
        }),
      )
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          kind: 'error',
          message: error instanceof Error ? error.message : '불러오지 못했습니다.',
        });
      });
    return () => controller.abort();
  }, [reloadKey]);

  const columns: Column<ChurchPosition>[] = [
    { key: 'name', header: '직책', render: (row) => row.name },
    { key: 'code', header: '코드', render: (row) => row.code },
    {
      key: 'authority_level',
      header: '레벨',
      numeric: true,
      render: (row) => (
        <span className="tabular-nums">
          {row.authority_level}
          {/* 숫자만 두면 무엇이 걸리는지 알 수 없다 */}
          {row.authority_level >= 100 && (
            <span className="ml-2 text-xs text-muted-foreground">사용자 삭제·복원</span>
          )}
          {row.authority_level >= 90 && row.authority_level < 100 && (
            <span className="ml-2 text-xs text-muted-foreground">팀 자료 열람</span>
          )}
        </span>
      ),
    },
    { key: 'display_order', header: '정렬', numeric: true, render: (row) => row.display_order },
    {
      key: 'actions',
      header: '',
      render: (row) => (
        <Button type="button" size="sm" variant="outline" onClick={() => setRemoving(row)}>
          보관
        </Button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <ManagePageHeader
        title="직책 관리"
        description="레벨 100만 다룰 수 있습니다. 레벨은 정렬이 아니라 권한 규칙입니다."
        actions={
          <Button type="button" onClick={() => setCreating(true)}>
            직책 추가
          </Button>
        }
      />

      <CreatePositionDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={() => setReloadKey((n) => n + 1)}
      />

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        title={`'${removing?.name ?? ''}' 직책을 보관할까요?`}
        description="이 직책을 가진 사람의 기록은 남습니다. 필요하면 다시 되살릴 수 있습니다."
        confirmLabel="보관"
        onConfirm={async () => {
          if (removing === null) return;
          await archivePosition(removing.id);
          toast.success(`'${removing.name}'을(를) 보관했습니다.`);
          setRemoving(null);
          setReloadKey((n) => n + 1);
        }}
      />

      {state.kind === 'loading' && <SkeletonStack />}
      {state.kind === 'error' && (
        <ErrorState title="직책을 불러오지 못했습니다" description={state.message} />
      )}
      {state.kind === 'ready' && (
        <DataTable
          caption="직책 목록"
          columns={columns}
          rows={state.items}
          rowKey={(row) => row.id}
        />
      )}

      {!isLive() && (
        <p className="text-sm text-muted-foreground">
          지금은 예시 데이터입니다. 저장하려면 실 서버에 연결해야 합니다.
        </p>
      )}
    </div>
  );
}

function CreatePositionDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [level, setLevel] = useState('10');
  const [order, setOrder] = useState('100');

  useEffect(() => {
    if (open) {
      setName('');
      setCode('');
      setLevel('10');
      setOrder('100');
    }
  }, [open]);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      context="교회 관리"
      title="직책 추가"
      description="코드는 시스템이 쓰는 이름이라 나중에 바꾸지 않습니다."
      submitLabel="추가"
      onSubmit={async () => {
        const trimmedName = name.trim();
        const trimmedCode = code.trim().toUpperCase();
        if (trimmedName === '' || trimmedCode === '') {
          throw new Error('직책 이름과 코드를 입력해 주세요.');
        }
        const authorityLevel = Number(level);
        const displayOrder = Number(order);
        if (!Number.isInteger(authorityLevel) || authorityLevel < 0 || authorityLevel > 100) {
          throw new Error('레벨은 0~100 사이 정수입니다.');
        }
        if (!Number.isInteger(displayOrder)) throw new Error('정렬은 정수입니다.');

        await createPosition({
          code: trimmedCode,
          name: trimmedName,
          authority_level: authorityLevel,
          display_order: displayOrder,
        });
        toast.success(`'${trimmedName}'을(를) 추가했습니다.`);
        onOpenChange(false);
        onCreated();
      }}
    >
      <div className="flex flex-col gap-4">
        <FieldRow>
          <Field label="직책 이름">
            {(id) => (
              <Input
                id={id}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="예: 부목사"
                autoFocus
              />
            )}
          </Field>
          <Field label="코드" hint="영문 대문자. 만든 뒤에는 바꾸지 않습니다.">
            {(id) => (
              <Input
                id={id}
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="ASSOCIATE_PASTOR"
              />
            )}
          </Field>
        </FieldRow>
        <FieldRow>
          <Field label="권한 레벨" hint="90 이상은 팀 자료 열람, 100은 사용자 삭제·복원.">
            {(id) => (
              <Input
                id={id}
                inputMode="numeric"
                value={level}
                onChange={(event) => setLevel(event.target.value)}
              />
            )}
          </Field>
          <Field label="정렬" hint="작을수록 위에 옵니다.">
            {(id) => (
              <Input
                id={id}
                inputMode="numeric"
                value={order}
                onChange={(event) => setOrder(event.target.value)}
              />
            )}
          </Field>
        </FieldRow>
      </div>
    </FormDialog>
  );
}
