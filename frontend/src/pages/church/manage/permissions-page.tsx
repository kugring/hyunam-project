import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTable, type Column } from '@/components/ui/data-table';
import { FormDialog } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { Field, FieldRow } from '@/components/worship/field';
import { ManagePageHeader } from '@/pages/church/manage/manage-page-header';
import { cn } from '@/lib/utils';
import { useList } from '@/lib/api/use-list';
import {
  grantPermission,
  isLive,
  listPermissionGrants,
  listUsers,
  revokePermission,
  type PermissionGrant,
  type PermissionGrantInput,
  type UserSummary,
} from '@/lib/api/resources/church-admin';

const SCOPE_LABEL: Record<PermissionGrantInput['scope_type'], string> = {
  GLOBAL: '전체',
  TEAM: '팀',
  WORSHIP: '워십',
  DEPARTMENT: '부서',
  OTHER: '기타 조직',
  RESOURCE: '자료',
};

/**
 * 미디어 위임 관리.
 *
 * 위임은 **되돌릴 수 있어야 한다.** 부여만 있고 회수가 없으면 잘못 준 권한이 영구히
 * 남는다 — 그래서 표마다 회수 버튼을 둔다.
 *
 * 서버는 이름이 아니라 `user_id`를 준다. 사용자 목록을 같이 불러 이름으로 바꾼다 —
 * "42에게 MEDIA_MANAGE를 줌"은 감사 화면으로 못 쓴다.
 */
export function ManagePermissionsPage() {
  const [granting, setGranting] = useState(false);
  const [revoking, setRevoking] = useState<PermissionGrant | null>(null);

  const grants = useList(listPermissionGrants, []);
  const users = useList((signal) => listUsers('ACTIVE', signal), []);

  const nameOf = useMemo(() => {
    const byId = new Map(users.items.map((user) => [user.id, user.name]));
    // 이름을 못 찾으면 ID를 그대로 보여준다. 빈칸으로 두면 행이 사라진 것처럼 보인다.
    return (id: string | null) => (id === null ? '—' : (byId.get(id) ?? `#${id}`));
  }, [users.items]);

  const columns: Column<PermissionGrant>[] = [
    { key: 'user', header: '대상', render: (r) => nameOf(r.grantee_user_id) },
    {
      key: 'code',
      header: '권한',
      render: (r) => <span className="font-mono text-sm">{r.permission_code}</span>,
    },
    {
      key: 'scope',
      header: '범위',
      render: (r) => (
        <>
          {SCOPE_LABEL[r.scope_type] ?? r.scope_type}
          {r.scope_id !== null && (
            <span className="ml-1 text-muted-foreground">#{r.scope_id}</span>
          )}
        </>
      ),
    },
    { key: 'by', header: '부여자', render: (r) => nameOf(r.granted_by_user_id) },
    {
      key: 'delegate',
      header: '재위임',
      render: (r) =>
        r.can_delegate ? '가능' : <span className="text-muted-foreground">불가</span>,
    },
    {
      key: 'actions',
      header: '',
      render: (r) => (
        <Button type="button" size="sm" variant="outline" onClick={() => setRevoking(r)}>
          회수
        </Button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <ManagePageHeader
        title="미디어 위임 관리"
        description="보유한 범위 안에서만 위임할 수 있습니다. 위임은 언제든 회수할 수 있습니다."
        actions={
          <Button type="button" onClick={() => setGranting(true)}>
            위임 부여
          </Button>
        }
      />

      <PageStatus
        status={grants.status}
        errorDescription={grants.error ?? undefined}
        emptyTitle="위임한 권한이 없습니다"
        emptyDescription="'위임 부여'로 담당자에게 권한을 넘길 수 있습니다."
        forbiddenDescription="위임 관리는 위임할 권한을 가진 사람만 볼 수 있습니다."
      >
        <DataTable
          caption="권한 위임 목록"
          columns={columns}
          rows={grants.items}
          rowKey={(r) => r.id}
        />
      </PageStatus>

      {!isLive() && (
        <p className="text-sm text-muted-foreground">
          지금은 예시 데이터입니다. 부여·회수는 실 서버에 연결해야 처리됩니다.
        </p>
      )}

      <GrantDialog
        open={granting}
        onOpenChange={setGranting}
        users={users.items}
        onGranted={grants.reload}
      />

      {/* 회수는 소프트 삭제다. 다시 부여할 수 있어서 '삭제'가 아니라 '회수'라 쓴다. */}
      <ConfirmDialog
        open={revoking !== null}
        onOpenChange={(open) => {
          if (!open) setRevoking(null);
        }}
        title="위임을 회수할까요?"
        target={
          revoking === null
            ? ''
            : `${nameOf(revoking.grantee_user_id)} · ${revoking.permission_code}`
        }
        description="회수하면 이 사람은 해당 권한으로 할 수 있던 일을 더 못 합니다."
        intent="destructive"
        softDelete
        confirmLabel="회수"
        onConfirm={async () => {
          if (revoking === null) return;
          try {
            // 낙관적 갱신 금지 — 권한은 서버가 받아들인 뒤에 화면에서 지운다.
            await revokePermission(revoking.id);
            toast.success('위임을 회수했습니다.');
            setRevoking(null);
            grants.reload();
          } catch (error) {
            toast.error(error instanceof Error ? error.message : '회수하지 못했습니다.');
          }
        }}
      />
    </div>
  );
}

/**
 * 위임 부여.
 *
 * 부여자와 수신자는 다를 수밖에 없다 — DB CHECK가 막는다. 자기 자신은 목록에서
 * 거르는 게 맞지만 "지금 누구인지"는 이 화면이 모른다. 서버 오류를 그대로 보여 준다.
 */
function GrantDialog({
  open,
  onOpenChange,
  users,
  onGranted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  users: UserSummary[];
  onGranted: () => void;
}) {
  const [granteeId, setGranteeId] = useState('');
  const [code, setCode] = useState('MEDIA_MANAGE');
  const [scopeType, setScopeType] = useState<PermissionGrantInput['scope_type']>('GLOBAL');
  const [scopeId, setScopeId] = useState('');
  const [canDelegate, setCanDelegate] = useState(false);
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) {
      setGranteeId('');
      setCode('MEDIA_MANAGE');
      setScopeType('GLOBAL');
      setScopeId('');
      setCanDelegate(false);
      setReason('');
    }
  }, [open]);

  const selectClass = cn(
    'h-10 w-full rounded-md border border-input bg-background px-3 text-sm',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
  );

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      context="교회 관리"
      title="위임 부여"
      description="내가 가진 범위 안에서만 넘길 수 있습니다."
      submitLabel="부여"
      onSubmit={async () => {
        if (granteeId === '') throw new Error('위임할 사람을 골라 주세요.');
        if (code.trim() === '') throw new Error('권한 코드를 입력해 주세요.');
        // GLOBAL은 대상이 교회 전체라 scope_id가 없다. 다른 범위는 무엇에 대한
        // 권한인지 지정해야 하고, 비면 서버가 GLOBAL로 오해할 여지가 생긴다.
        if (scopeType !== 'GLOBAL' && scopeId.trim() === '') {
          throw new Error('전체 범위가 아니면 대상 ID가 필요합니다.');
        }
        const trimmedReason = reason.trim();

        await grantPermission({
          grantee_user_id: granteeId,
          permission_code: code.trim(),
          scope_type: scopeType,
          scope_id: scopeType === 'GLOBAL' ? null : scopeId.trim(),
          can_delegate: canDelegate,
          reason: trimmedReason === '' ? null : trimmedReason,
        });
        toast.success('위임했습니다.');
        onGranted();
      }}
    >
      <div className="flex flex-col gap-4">
        <Field label="위임할 사람">
          {(id) => (
            <select
              id={id}
              value={granteeId}
              onChange={(event) => setGranteeId(event.target.value)}
              className={selectClass}
            >
              <option value="">고르세요</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
            </select>
          )}
        </Field>

        <FieldRow>
          <Field label="권한 코드" hint="예: MEDIA_MANAGE">
            {(id) => (
              <Input
                id={id}
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                className="font-mono"
              />
            )}
          </Field>
          <Field label="범위">
            {(id) => (
              <select
                id={id}
                value={scopeType}
                onChange={(event) =>
                  setScopeType(event.target.value as PermissionGrantInput['scope_type'])
                }
                className={selectClass}
              >
                {(
                  Object.keys(SCOPE_LABEL) as Array<PermissionGrantInput['scope_type']>
                ).map((value) => (
                  <option key={value} value={value}>
                    {SCOPE_LABEL[value]}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </FieldRow>

        {scopeType !== 'GLOBAL' && (
          <Field label="대상 ID" hint="어느 팀·부서·자료에 대한 권한인지">
            {(id) => (
              <Input
                id={id}
                inputMode="numeric"
                value={scopeId}
                onChange={(event) => setScopeId(event.target.value)}
              />
            )}
          </Field>
        )}

        <Field label="재위임" hint="이 사람이 다른 사람에게 또 넘길 수 있게 합니다.">
          {(id) => (
            <label className="flex items-center gap-2 text-sm">
              <input
                id={id}
                type="checkbox"
                checked={canDelegate}
                onChange={(event) => setCanDelegate(event.target.checked)}
                className="size-4"
              />
              재위임 허용
            </label>
          )}
        </Field>

        <Field label="사유" optional hint="나중에 왜 줬는지 찾을 때 씁니다.">
          {(id) => (
            <Input
              id={id}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="예: 미디어팀 총괄"
            />
          )}
        </Field>
      </div>
    </FormDialog>
  );
}
