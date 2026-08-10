import { useEffect, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { MANAGE_ORG_CATEGORY_LABEL } from '@/features/church/manage-fixtures';
import { PageStatus } from '@/components/feedback/page-status';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import { FormDialog } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { Field, FieldRow } from '@/components/worship/field';
import { ManagePageHeader } from '@/pages/church/manage/manage-page-header';
import { cn } from '@/lib/utils';
import { useList } from '@/lib/api/use-list';
import {
  createDepartment,
  createOther,
  isLive,
  listDepartments,
  listOthers,
  type DepartmentInput,
  type OrgRow,
} from '@/lib/api/resources/church-admin';

const columns: Column<OrgRow>[] = [
  { key: 'name', header: '이름', render: (r) => r.name },
  {
    key: 'category',
    header: '유형',
    render: (r) => MANAGE_ORG_CATEGORY_LABEL[r.category],
  },
  {
    key: 'description',
    header: '설명',
    render: (r) => r.description ?? <span className="text-muted-foreground">—</span>,
  },
];

/**
 * 부서·기타 조직 관리.
 *
 * 생성 폼만 종류가 다르고(부서는 category·sort_order가 있다) 목록 골격은 같아서
 * 화면 하나가 둘을 그린다. 폼 종류는 render prop으로 가른다.
 *
 * 만든 뒤 목록을 다시 부른다 — 표가 그대로면 "저장이 안 됐나" 싶어진다.
 */
function OrgManagePage({
  title,
  description,
  load,
  caption,
  renderCreateDialog,
}: {
  title: string;
  description: string;
  load: (signal: AbortSignal) => Promise<OrgRow[]>;
  caption: string;
  renderCreateDialog: (props: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onCreated: () => void;
  }) => ReactNode;
}) {
  const [creating, setCreating] = useState(false);
  const { status, items, error, reload } = useList(load, []);

  return (
    <div className="flex flex-col gap-4">
      <ManagePageHeader
        title={title}
        description={description}
        actions={
          <Button type="button" onClick={() => setCreating(true)}>
            조직 추가
          </Button>
        }
      />
      {renderCreateDialog({ open: creating, onOpenChange: setCreating, onCreated: reload })}
      <PageStatus
        status={status}
        errorDescription={error ?? undefined}
        emptyTitle="등록된 조직이 없습니다"
        emptyDescription="'조직 추가'로 첫 조직을 만들어 주세요."
        forbiddenDescription="조직 관리는 ORG_MANAGE 권한이 있어야 볼 수 있습니다."
      >
        <DataTable caption={caption} columns={columns} rows={items} rowKey={(r) => r.id} />
      </PageStatus>
      {!isLive() && (
        <p className="text-sm text-muted-foreground">
          지금은 예시 데이터입니다. 조직 생성은 실 서버에 연결해야 처리됩니다.
        </p>
      )}
    </div>
  );
}

export function ManageDepartmentsPage() {
  return (
    <OrgManagePage
      title="부서 관리"
      description="Department·구성원 lifecycle 골격."
      load={listDepartments}
      caption="부서 관리"
      renderCreateDialog={(props) => <CreateDepartmentDialog {...props} />}
    />
  );
}

export function ManageOthersPage() {
  return (
    <OrgManagePage
      title="기타 조직 관리"
      description="Other·OtherMember 관리. 화면명 기타 조직."
      load={listOthers}
      caption="기타 조직 관리"
      renderCreateDialog={(props) => <CreateOtherDialog {...props} />}
    />
  );
}

/* openapi.json CreateDepartmentBodyDto의 DepartmentCategory. fixture 라벨의
 * OTHER_ORG는 기타 조직 표시용이라 부서 생성에는 넣지 않는다. */
const DEPARTMENT_CATEGORIES = ['AGENCY', 'CHURCH_SCHOOL', 'MISSION', 'OTHER'] as const;

function CreateDepartmentDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<DepartmentInput['category']>('AGENCY');
  const [description, setDescription] = useState('');
  const [order, setOrder] = useState('100');

  useEffect(() => {
    if (open) {
      setName('');
      setCategory('AGENCY');
      setDescription('');
      setOrder('100');
    }
  }, [open]);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      context="교회 관리"
      title="부서 추가"
      description="부서는 소프트 삭제 대상이라 만든 뒤에도 보관·복원할 수 있습니다."
      submitLabel="추가"
      onSubmit={async () => {
        const trimmedName = name.trim();
        if (trimmedName === '') throw new Error('부서 이름을 입력해 주세요.');
        const sortOrder = Number(order);
        if (!Number.isInteger(sortOrder)) throw new Error('정렬은 정수입니다.');
        const trimmedDescription = description.trim();

        await createDepartment({
          name: trimmedName,
          category,
          description: trimmedDescription === '' ? null : trimmedDescription,
          sort_order: sortOrder,
        });
        toast.success(`'${trimmedName}' 부서를 추가했습니다.`);
        onCreated();
      }}
    >
      <div className="flex flex-col gap-4">
        <FieldRow>
          <Field label="부서 이름">
            {(id) => (
              <Input
                id={id}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="예: 초등부"
                autoFocus
              />
            )}
          </Field>
          <Field label="유형">
            {(id) => (
              /* 4개짜리 분류에는 native select가 낫다 — 태블릿에서 OS 피커가 뜨고
                 접근성도 따로 만들 게 없다. */
              <select
                id={id}
                value={category}
                onChange={(event) =>
                  setCategory(event.target.value as DepartmentInput['category'])
                }
                className={cn(
                  'h-10 w-full rounded-md border border-input bg-background px-3 text-sm',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                )}
              >
                {DEPARTMENT_CATEGORIES.map((value) => (
                  <option key={value} value={value}>
                    {MANAGE_ORG_CATEGORY_LABEL[value]}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </FieldRow>
        <Field label="설명" optional>
          {(id) => (
            <Input
              id={id}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="예: 초등학생 예배·양육"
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
      </div>
    </FormDialog>
  );
}

function CreateOtherDialog({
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
      context="교회 관리"
      title="기타 조직 추가"
      description="부서·찬양팀이 아닌 소모임은 기타 조직으로 관리합니다."
      submitLabel="추가"
      onSubmit={async () => {
        const trimmedName = name.trim();
        if (trimmedName === '') throw new Error('조직 이름을 입력해 주세요.');
        const trimmedDescription = description.trim();

        await createOther({
          name: trimmedName,
          description: trimmedDescription === '' ? null : trimmedDescription,
        });
        toast.success(`'${trimmedName}'을(를) 추가했습니다.`);
        onCreated();
      }}
    >
      <div className="flex flex-col gap-4">
        <Field label="조직 이름">
          {(id) => (
            <Input
              id={id}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="예: 독서 모임"
              autoFocus
            />
          )}
        </Field>
        <Field label="설명" optional>
          {(id) => (
            <Input
              id={id}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="모임 성격을 한 줄로"
            />
          )}
        </Field>
      </div>
    </FormDialog>
  );
}
