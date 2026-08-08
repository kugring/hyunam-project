import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { FormDialog } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { SkeletonStack } from '@/components/ui/skeleton';
import {
  daysUntil,
  formatDDay,
  formatSeoulDateTime,
  seoulDateKey,
} from '@/features/worship/d-day';
import { buildMonthGrid, shiftMonth, WEEKDAY_LABELS } from '@/features/worship/month-grid';
import { getAuthMe } from '@/lib/api/resources/auth';
import {
  createPraise,
  getWorshipTeam,
  listPraises,
  listWorshipTeamMembers,
  type Praise,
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
      praises: Praise[];
      members: WorshipTeamMember[];
      viewerIsLeader: boolean;
    };

/**
 * 팀 홈 — 달력과 리스트를 같이 둔다.
 *
 * 달력은 "이 달에 몇 번 서는가"를, 리스트는 "각 예배가 얼마나 준비됐는가"를 답한다.
 * 하나만 두면 매번 반대쪽 질문에 화면을 다시 옮겨야 한다.
 */
export function WorshipTeamHomePage() {
  const { teamId = '' } = useParams();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [creating, setCreating] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;

    async function load() {
      try {
        const [team, praises, members, me] = await Promise.all([
          getWorshipTeam(teamId, { signal }),
          listPraises(teamId, { signal }),
          listWorshipTeamMembers(teamId, { signal }),
          getAuthMe({ signal }),
        ]);
        const mine = members.data.items.find((member) => member.user_id === me.data.id);
        setState({
          kind: 'ready',
          team: team.data,
          praises: praises.data.items,
          members: members.data.items,
          viewerIsLeader: mine?.is_leader ?? false,
        });
      } catch (error) {
        if (signal.aborted) return;
        setState({
          kind: 'error',
          message: error instanceof Error ? error.message : '불러오지 못했습니다.',
        });
      }
    }

    void load();
    return () => controller.abort();
  }, [teamId, reloadKey]);

  const cells = useMemo(() => buildMonthGrid(year, month), [year, month]);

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

  const { team, praises, members, viewerIsLeader } = state;

  // 달력 칸에 붙일 예배를 날짜 키로 모은다. 같은 날 두 번 설 수도 있다.
  const byDate = new Map<string, Praise[]>();
  for (const praise of praises) {
    const key = seoulDateKey(praise.scheduled_at);
    byDate.set(key, [...(byDate.get(key) ?? []), praise]);
  }

  const monthPraises = praises
    .filter((praise) => seoulDateKey(praise.scheduled_at).startsWith(monthPrefix(year, month)))
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));

  function shift(delta: number) {
    const next = shiftMonth(year, month, delta);
    setYear(next.year);
    setMonth(next.month);
  }

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/worship" className="text-sm text-muted-foreground hover:underline">
            ← 홈
          </Link>
          <h1 className="mt-1 text-2xl font-bold">{team.name}</h1>
          {team.description !== null && (
            <p className="mt-1 text-sm text-muted-foreground">{team.description}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {/* 예배를 만들 수 있는 건 인도자다. 콘티·편성이 여기에 매달린다. */}
          {viewerIsLeader && (
            <Button type="button" size="md" onClick={() => setCreating(true)}>
              예배 만들기
            </Button>
          )}
          <Button asChild size="md" variant="outline">
            <Link to={`/worship/teams/${teamId}/templates`}>콘티 템플릿</Link>
          </Button>
          {/* 설정은 인도자만 여닫는다. 다른 사람에게는 아예 안 보인다. */}
          {viewerIsLeader && (
            <Button asChild size="md" variant="outline">
              <Link to={`/worship/teams/${teamId}/settings`}>팀 설정</Link>
            </Button>
          )}
        </div>
      </header>

      <CreatePraiseDialog
        open={creating}
        onOpenChange={setCreating}
        teamId={teamId}
        defaultDate={nextSunday(now)}
        onCreated={() => setReloadKey((n) => n + 1)}
      />

      <div className="flex items-center gap-3">
        <Button type="button" size="sm" variant="outline" onClick={() => shift(-1)}>
          이전 달
        </Button>
        <p className="text-lg font-semibold tabular-nums">
          {year}년 {month}월
        </p>
        <Button type="button" size="sm" variant="outline" onClick={() => shift(1)}>
          다음 달
        </Button>
      </div>

      <div
        className="grid grid-cols-7 gap-1"
        role="grid"
        aria-label={`${year}년 ${month}월 예배 일정`}
      >
        {WEEKDAY_LABELS.map((label) => (
          <div key={label} className="py-1 text-center text-xs text-muted-foreground">
            {label}
          </div>
        ))}
        {cells.map((cell, index) =>
          cell === null ? (
            <div key={`pad-${index}`} />
          ) : (
            <div
              key={cell.date}
              className={cn(
                'flex min-h-16 flex-col gap-0.5 rounded-lg border p-1 text-sm',
                (byDate.get(cell.date) ?? []).length > 0
                  ? 'border-primary/50 bg-primary/10'
                  : 'border-border text-muted-foreground',
              )}
            >
              <span className="tabular-nums">{cell.day}</span>
              {(byDate.get(cell.date) ?? []).map((praise) => (
                <Link
                  key={praise.id}
                  to={`/worship/teams/${teamId}/praises/${praise.id}`}
                  className="truncate text-[11px] font-medium underline-offset-2 hover:underline"
                >
                  {praise.title}
                </Link>
              ))}
            </div>
          ),
        )}
      </div>

      <section>
        <h2 className="mb-3 text-base font-semibold">{month}월 예배</h2>
        {monthPraises.length === 0 ? (
          <EmptyState
            title="이 달에 잡힌 예배가 없습니다"
            description="인도자가 예배를 만들면 달력과 여기에 함께 나타납니다."
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {monthPraises.map((praise) => (
              <li key={praise.id}>
                <Link
                  to={`/worship/teams/${teamId}/praises/${praise.id}`}
                  className={cn(
                    'flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-lg border px-4 py-3',
                    'border-[var(--worship-item-border)] bg-[var(--worship-item-bg)]',
                    'transition-colors hover:bg-[var(--worship-item-hover-bg)]',
                  )}
                >
                  <span className="font-medium">{formatSeoulDateTime(praise.scheduled_at)}</span>
                  <span>{praise.title}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {formatDDay(daysUntil(praise.scheduled_at, now))}
                  </span>
                  {praise.theme === null && praise.scripture_reference === null ? (
                    <Badge variant="warning">주제·말씀 미정</Badge>
                  ) : (
                    <Badge variant="success">
                      {praise.theme ?? praise.scripture_reference}
                    </Badge>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-base font-semibold">구성원 {members.length}명</h2>
        <ul className="flex flex-wrap gap-2">
          {members.map((member) => (
            <li
              key={member.id}
              className="rounded-full border border-border px-3 py-1.5 text-sm"
            >
              {member.user_name ?? '(이름 없음)'}
              {member.default_session_role !== null && (
                <span className="ml-1 text-muted-foreground">
                  · {member.default_session_role}
                </span>
              )}
              {member.is_leader && (
                <Badge variant="brand" className="ml-2">
                  인도자
                </Badge>
              )}
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}

function monthPrefix(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

/**
 * 예배 만들기.
 *
 * 날짜 기본값을 **다음 일요일**로 둔다. 예배는 거의 주일이고, 오늘 날짜로 열어 두면
 * 매번 달력을 앞으로 돌리게 된다.
 *
 * 입력은 `<input type="date">`·`type="time"`이다. 커스텀 피커를 붙이지 않는다 —
 * 태블릿에서 OS 기본 피커가 손가락에 더 맞고 접근성도 공짜다.
 */
function CreatePraiseDialog({
  open,
  onOpenChange,
  teamId,
  defaultDate,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  teamId: string;
  defaultDate: string;
  onCreated: () => void;
}) {
  const [title, setTitle] = useState('주일 3부');
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState('11:00');

  useEffect(() => {
    if (open) {
      setTitle('주일 3부');
      setDate(defaultDate);
      setTime('11:00');
    }
  }, [open, defaultDate]);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="예배 만들기"
      description="주제·말씀은 만든 뒤 예배 상세에서 채웁니다."
      submitLabel="만들기"
      onSubmit={async () => {
        const name = title.trim();
        if (name === '') throw new Error('예배 이름을 입력해 주세요.');
        if (date === '' || time === '') throw new Error('날짜와 시각을 정해 주세요.');
        await createPraise(teamId, {
          title: name,
          // 입력은 서울 기준 벽시계 시각이다. 서버는 ISO를 받으므로 +09:00을 붙여 보낸다.
          // 그냥 `new Date('2026-08-09T11:00')`로 만들면 브라우저 시간대에 끌려간다.
          scheduled_at: `${date}T${time}:00+09:00`,
        });
        toast.success(`${date} ${time} '${name}'을(를) 만들었습니다.`);
        onOpenChange(false);
        onCreated();
      }}
    >
      <div className="flex flex-col gap-4">
        <div>
          <label htmlFor="praise-title" className="mb-1 block text-sm font-medium">
            예배 이름
          </label>
          <Input
            id="praise-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="예: 주일 3부"
          />
        </div>
        <div className="flex flex-wrap gap-4">
          <div className="min-w-40 flex-1">
            <label htmlFor="praise-date" className="mb-1 block text-sm font-medium">
              날짜
            </label>
            <Input
              id="praise-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
          <div className="min-w-32 flex-1">
            <label htmlFor="praise-time" className="mb-1 block text-sm font-medium">
              시각
            </label>
            <Input
              id="praise-time"
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
            />
          </div>
        </div>
      </div>
    </FormDialog>
  );
}

/** 다음 일요일(오늘이 일요일이면 오늘). 서울 기준 `YYYY-MM-DD`. */
function nextSunday(now: Date): string {
  const today = seoulDateKey(now);
  const base = new Date(`${today}T00:00:00.000Z`);
  base.setUTCDate(base.getUTCDate() + ((7 - base.getUTCDay()) % 7));
  return base.toISOString().slice(0, 10);
}
