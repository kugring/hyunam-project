import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { SkeletonStack } from '@/components/ui/skeleton';
import { formatSeoulDateTime } from '@/features/worship/d-day';
import {
  getLineup,
  getPraise,
  listSessionRoles,
  listWorshipTeamMembers,
  patchLineup,
  patchLineupSlot,
  type Lineup,
  type LineupSlot,
  type Praise,
  type SessionRole,
  type WorshipTeamMember,
} from '@/lib/api/resources/worship';
import { cn } from '@/lib/utils';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; praise: Praise; lineup: Lineup; roles: SessionRole[] };

const AVAILABILITY_LABEL: Record<string, string> = {
  AVAILABLE: '가능',
  UNAVAILABLE: '불가',
  MAYBE: '애매',
};

/**
 * 편성 배정.
 *
 * 가용성은 **경고이지 제약이 아니다**(§5.3). 불가·애매인 사람도 배정할 수 있고
 * 화면은 경고만 띄운다. 막으면 인도자가 시스템 밖에서 정하고 나중에 형식적으로
 * 입력하게 되어 가용성 데이터 자체가 죽는다.
 */
export function WorshipLineupEditPage() {
  const { teamId = '', praiseId = '' } = useParams();
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [members, setMembers] = useState<WorshipTeamMember[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((n) => n + 1);

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;

    Promise.all([
      getPraise(praiseId, { signal }),
      getLineup(praiseId, { signal }),
      listSessionRoles(teamId, { signal }),
      listWorshipTeamMembers(teamId, { signal }),
    ])
      .then(([praise, lineup, roles, teamMembers]) => {
        setMembers(teamMembers.data.items);
        setState({
          kind: 'ready',
          praise: praise.data,
          lineup: lineup.data,
          roles: roles.data.items,
        });
      })
      .catch((error: unknown) => {
        if (signal.aborted) return;
        setState({
          kind: 'error',
          message: error instanceof Error ? error.message : '불러오지 못했습니다.',
        });
      });

    return () => controller.abort();
  }, [praiseId, teamId, reloadKey]);

  if (state.kind === 'loading') {
    return (
      <section aria-busy="true">
        <SkeletonStack />
      </section>
    );
  }
  if (state.kind === 'error') {
    return <ErrorState title="편성을 불러오지 못했습니다" description={state.message} />;
  }

  const { praise, lineup, roles } = state;

  async function toggleStatus(next: 'DRAFT' | 'CONFIRMED') {
    try {
      await patchLineup(lineup.id, { status: next });
      toast.success(next === 'CONFIRMED' ? '편성을 확정했습니다.' : '초안으로 되돌렸습니다.');
      reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '바꾸지 못했습니다.');
    }
  }
  // 역할별로 자리를 모은다. 역할이 있는데 자리가 없으면 "미정" 줄로 남긴다 —
  // 빈 자리 자체가 의미를 가지므로 목록에서 사라지면 안 된다.
  const byRole = roles.map((role) => ({
    role,
    slots: lineup.slots.filter((slot) => slot.session_role_id === role.id),
  }));

  return (
    <section className="flex flex-col gap-5">
      <header>
        <Link
          to={`/worship/teams/${teamId}/praises/${praiseId}`}
          className="text-sm text-muted-foreground hover:underline"
        >
          ← 예배 상세
        </Link>
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-2xl font-bold">편성 배정</h1>
          <p className="text-sm text-muted-foreground">
            {formatSeoulDateTime(praise.scheduled_at)} · {praise.title}
          </p>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <Badge variant={lineup.status === 'CONFIRMED' ? 'success' : 'warning'}>
          {lineup.status === 'CONFIRMED' ? '확정' : '초안'}
        </Badge>
        {lineup.unassigned_count > 0 && (
          <span className="text-muted-foreground">빈 자리 {lineup.unassigned_count}개</span>
        )}
        <span className="text-muted-foreground">
          확정은 잠금이 아닙니다. 확정 뒤에도 배정을 고칠 수 있습니다.
        </span>
        {/*
         * solid variant는 sm을 쓸 수 없다(라벨 대비가 18px 이상에서만 성립).
         * 확정은 이 화면의 주 동작이라 md solid로 두고, 되돌리기는 outline sm이다.
         */}
        {lineup.status === 'CONFIRMED' ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void toggleStatus('DRAFT')}
          >
            초안으로
          </Button>
        ) : (
          <Button type="button" size="md" onClick={() => void toggleStatus('CONFIRMED')}>
            확정
          </Button>
        )}
      </div>

      {roles.length === 0 ? (
        <EmptyState
          title="세션 역할이 없습니다"
          description="팀 설정에서 메인 건반·드럼 같은 역할을 먼저 만듭니다."
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {byRole.map(({ role, slots }) => (
            <li key={role.id}>
              <RoleRow
                role={role}
                slots={slots}
                members={members}
                onAssign={async (slotId, userId) => {
                  try {
                    await patchLineupSlot(lineup.id, slotId, { user_id: userId });
                    reload();
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : '배정하지 못했습니다.');
                  }
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RoleRow({
  role,
  slots,
  members,
  onAssign,
}: {
  role: SessionRole;
  slots: LineupSlot[];
  members: WorshipTeamMember[];
  onAssign: (slotId: string, userId: string | null) => void;
}) {
  const empty = slots.length === 0;

  return (
    <div
      className={cn(
        'rounded-lg border px-4 py-3',
        empty
          ? 'border-dashed border-border'
          : 'border-[var(--worship-item-border)] bg-[var(--worship-item-bg)]',
      )}
    >
      <div className="flex flex-wrap items-baseline gap-3">
        <span className="w-24 shrink-0 text-sm font-medium">{role.name}</span>
        {empty ? (
          <span className="text-sm text-muted-foreground">미정</span>
        ) : (
          <ul className="flex flex-1 flex-col gap-1">
            {slots.map((slot) => (
              <li key={slot.id} className="flex flex-wrap items-baseline gap-2 text-sm">
                {/*
                 * 가용성은 경고이지 제약이 아니다(§5.3). 그래서 '불가'인 사람도
                 * 목록에서 빼지 않고 표시만 붙인다 — 인도자가 알고도 부탁하는 경우가 있다.
                 */}
                <label className="sr-only" htmlFor={`slot-${slot.id}`}>
                  {role.name} 자리에 배정
                </label>
                <select
                  id={`slot-${slot.id}`}
                  value={slot.user_id ?? ''}
                  onChange={(event) =>
                    onAssign(slot.id, event.target.value === '' ? null : event.target.value)
                  }
                  className={cn(
                    'h-9 min-w-36 rounded-md border border-input bg-background px-2 text-sm',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                    slot.user_id === null && 'text-muted-foreground',
                  )}
                >
                  <option value="">미정</option>
                  {members.map((member) => (
                    <option key={member.id} value={member.user_id}>
                      {member.user_name ?? '(이름 없음)'}
                    </option>
                  ))}
                </select>
                {slot.availability_status !== null && (
                  <span className="text-xs">
                    <Badge
                      variant={slot.availability_status === 'UNAVAILABLE' ? 'destructive' : 'warning'}
                    >
                      ⚠ {AVAILABILITY_LABEL[slot.availability_status] ?? slot.availability_status}
                    </Badge>
                    {slot.availability_note !== null && (
                      <span className="ml-2 text-muted-foreground">{slot.availability_note}</span>
                    )}
                  </span>
                )}
                {slot.note !== null && (
                  <span className="text-xs text-muted-foreground">{slot.note}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
