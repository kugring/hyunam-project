import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { SkeletonStack } from '@/components/ui/skeleton';
import {
  ScheduleCalendar,
  type AvailabilityStatus,
} from '@/components/worship/schedule-calendar';
import { SetlistTimebar } from '@/components/worship/setlist-timebar';
import {
  daysUntil,
  formatDDay,
  formatSeoulDateTime,
  isSetlistOverdue,
  seoulDateKey,
  SETLIST_DEADLINE_DAYS,
} from '@/features/worship/d-day';
import { shiftMonth } from '@/features/worship/month-grid';
import { getAuthMe } from '@/lib/api/resources/auth';
import {
  getSetListByPraise,
  listAvailability,
  listMyAssignments,
  replaceAvailability,
  type Cue,
  type MyAssignment,
} from '@/lib/api/resources/worship';
import { cn } from '@/lib/utils';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; items: MyAssignment[]; cues: Cue[] };

/**
 * 워십 홈 — 대시보드.
 *
 * 이 화면의 한 가지 일: **"이번 주일까지 내가 뭘 해야 하나"를 3초 안에 답한다.**
 * 그리고 그 답이 곧 문이어야 한다 — 읽고 나서 어디로 갈지 다시 찾게 하지 않는다.
 *
 * 팀은 고르는 게 아니라 이미 정해져 있다. 찬양팀은 대개 한 팀이고, 겸직자는 드물다.
 * 선택 UI를 두면 매번 "당연한 답"을 한 번 더 누르게 된다 — 팀 이름은 머리글에 두고
 * 여러 팀일 때만 바꾸는 길을 준다.
 */
export function WorshipHomePage() {
  const now = useMemo(() => new Date(), []);
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [availability, setAvailability] = useState<Map<string, AvailabilityStatus>>(new Map());
  const [teamId, setTeamId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;

    async function load() {
      try {
        const assignments = await listMyAssignments({ signal });
        const items = assignments.data.items;
        const next = items[0] ?? null;

        // 다음 예배의 콘티만 더 받는다. 타임바는 맨 앞 카드에서만 쓰므로
        // 전부 받으면 안 쓸 데이터를 예배 수만큼 끌고 온다.
        const setList =
          next === null || next.set_list_id === null
            ? null
            : await getSetListByPraise(next.praise_id, { signal }).catch(() => null);

        setState({ kind: 'ready', items, cues: setList?.data.cues ?? [] });
        if (next !== null) setTeamId(next.worship_team_id);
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
  }, []);

  // 가용성은 달을 넘길 때마다 그 달만 받는다.
  useEffect(() => {
    if (teamId === null) return;
    const controller = new AbortController();
    const signal = controller.signal;

    async function load() {
      try {
        const [me, marks] = await Promise.all([
          getAuthMe({ signal }),
          listAvailability(teamId!, { year, month }, { signal }),
        ]);
        // 서버는 팀 전체를 준다(인도자가 편성 짤 때 쓴다). 달력은 내 것만 그린다.
        setAvailability(
          new Map(
            marks.data.items
              .filter((item) => item.user_id === me.data.id)
              .map((item) => [item.target_date, item.status]),
          ),
        );
      } catch {
        if (!signal.aborted) setAvailability(new Map());
      }
    }

    void load();
    return () => controller.abort();
  }, [teamId, year, month]);

  if (state.kind === 'loading') {
    return (
      <section aria-busy="true">
        <SkeletonStack />
      </section>
    );
  }
  if (state.kind === 'error') {
    return <ErrorState title="불러오지 못했습니다" description={state.message} />;
  }

  const { items, cues } = state;
  const next = items[0] ?? null;
  const later = items.slice(1);
  const teamName = next?.worship_team_name ?? '찬양팀';

  async function cycleAvailability(date: string, status: AvailabilityStatus | null) {
    if (teamId === null) return;
    const previous = availability;
    const draft = new Map(previous);
    if (status === null) draft.delete(date);
    else draft.set(date, status);
    setAvailability(draft);

    try {
      // 월 단위 통째 교체다. 달력이 그 달 전체를 들고 있어 부분 갱신보다 어긋날 여지가 적다.
      await replaceAvailability(teamId, {
        year,
        month,
        entries: [...draft].map(([target, value]) => ({ date: target, status: value })),
      });
    } catch (error) {
      setAvailability(previous);
      toast.error(error instanceof Error ? error.message : '저장하지 못했습니다.');
    }
  }

  return (
    <section className="flex flex-col gap-5">
      <TeamBar teamName={teamName} teamId={teamId} next={next} now={now} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="flex flex-col gap-5">
          {next === null ? (
            <EmptyState
              title="다가오는 예배가 없습니다"
              description="인도자가 예배를 만들면 여기에 나타납니다."
            />
          ) : (
            <NextPraiseCard item={next} cues={cues} days={daysUntil(next.scheduled_at, now)} />
          )}

          {later.length > 0 && <UpcomingList items={later} now={now} />}
        </div>

        <CalendarPanel
          year={year}
          month={month}
          items={items}
          availability={availability}
          onShift={(delta) => {
            const shifted = shiftMonth(year, month, delta);
            setYear(shifted.year);
            setMonth(shifted.month);
          }}
          onCycle={(date, status) => void cycleAvailability(date, status)}
          selectedDate={next === null ? null : seoulDateKey(next.scheduled_at)}
        />
      </div>
    </section>
  );
}

/** 팀은 이미 정해져 있다. 고르는 자리가 아니라 지금 어디에 있는지 알려주는 자리다. */
function TeamBar({
  teamName,
  teamId,
  next,
  now,
}: {
  teamName: string;
  teamId: string | null;
  next: MyAssignment | null;
  now: Date;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--worship-item-border)] pb-4">
      <div className="flex items-baseline gap-3">
        <h1 className="text-xl font-bold">{teamName}</h1>
        {next !== null && (
          <p className="text-sm text-muted-foreground">
            다음 {formatSeoulDateTime(next.scheduled_at)} ·{' '}
            <span className="tabular-nums">{formatDDay(daysUntil(next.scheduled_at, now))}</span>
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {teamId !== null && (
          <Button asChild size="sm" variant="ghost">
            <Link to={`/worship/teams/${teamId}`}>전체 일정</Link>
          </Button>
        )}
        {/* 겸직자만 쓰는 길. 한 팀이면 여기서 팀 고르기 화면이 곧장 팀 홈으로 넘어간다. */}
        <Button asChild size="sm" variant="ghost">
          <Link to="/worship/teams">팀 바꾸기</Link>
        </Button>
      </div>
    </header>
  );
}

/**
 * 다음 예배 카드.
 *
 * D-day가 가장 큰 글자다(워십디자인 §5). 그 아래로 주제·내 자리·경고가 오고,
 * 카드 바닥을 콘티 타임바가 받친다 — 이번 예배가 어떤 모양인지가 카드의 토대다.
 */
function NextPraiseCard({
  item,
  cues,
  days,
}: {
  item: MyAssignment;
  cues: Cue[];
  days: number;
}) {
  const base = `/worship/teams/${item.worship_team_id}/praises/${item.praise_id}`;

  return (
    <article className="overflow-hidden rounded-xl border border-[var(--worship-item-border)] bg-[var(--worship-panel)] shadow-[var(--shadow-worship-item)]">
      <div className="flex flex-wrap items-start justify-between gap-4 p-5 pb-4">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">
            {formatSeoulDateTime(item.scheduled_at)}
          </p>
          <h2 className="mt-0.5 text-2xl font-bold">{item.title}</h2>
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <div className="flex gap-2">
              <dt className="text-muted-foreground">주제</dt>
              <dd>{item.theme ?? <span className="text-muted-foreground">미정</span>}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-muted-foreground">본문</dt>
              <dd>
                {item.scripture_reference ?? <span className="text-muted-foreground">미정</span>}
              </dd>
            </div>
            {item.my_roles.length > 0 && (
              <div className="flex gap-2">
                <dt className="text-muted-foreground">내 자리</dt>
                <dd className="font-medium">{item.my_roles.join(' · ')}</dd>
              </div>
            )}
          </dl>
        </div>
        {/*
         * 카드에서 가장 큰 글자. 다른 건 다 이걸 설명한다.
         * 스케일은 text-4xl(44px)이 끝이다 — theme.css가 `--text-*: initial`로
         * Tailwind 기본값을 지워서 없는 단계를 쓰면 조용히 16px로 떨어진다.
         */}
        <p className="text-4xl font-bold leading-none tabular-nums">{formatDDay(days)}</p>
      </div>

      <WarningList item={item} days={days} />

      {cues.length > 0 && (
        <Link
          to={`${base}/setlist`}
          className={cn(
            'block border-t border-[var(--worship-item-border)] px-5 py-4 transition-colors',
            'hover:bg-[var(--worship-item-hover-bg)]',
            'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
          )}
        >
          <SetlistTimebar cues={cues} />
        </Link>
      )}

      {/* 세 개의 문. 카드를 읽고 나면 다음 동작이 여기 있다. */}
      <nav className="grid grid-cols-3 gap-px border-t border-[var(--worship-item-border)] bg-[var(--worship-item-border)]">
        <DoorLink to={`${base}/setlist`} label="콘티" hint={cueHint(item)} />
        <DoorLink to={`${base}/lineup`} label="편성" hint={lineupHint(item)} />
        <DoorLink to={base} label="예배 상세" hint="주제 · 의견" />
      </nav>
    </article>
  );
}

function DoorLink({ to, label, hint }: { to: string; label: string; hint: string }) {
  return (
    <Link
      to={to}
      className={cn(
        'flex min-h-16 flex-col justify-center gap-0.5 bg-[var(--worship-panel)] px-4 py-3',
        'transition-colors hover:bg-[var(--worship-item-hover-bg)]',
        'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
      )}
    >
      <span className="text-sm font-medium">{label}</span>
      <span className="text-xs text-muted-foreground">{hint}</span>
    </Link>
  );
}

function cueHint(item: MyAssignment): string {
  return item.cue_count === 0 ? '비어 있음' : `${item.cue_count}개 순서`;
}

function lineupHint(item: MyAssignment): string {
  if (item.unassigned_count > 0) return `빈 자리 ${item.unassigned_count}개`;
  return item.lineup_status === 'CONFIRMED' ? '확정' : '초안';
}

function WarningList({ item, days }: { item: MyAssignment; days: number }) {
  const overdue = isSetlistOverdue(days);
  const warnings: string[] = [];

  if (item.theme === null && item.scripture_reference === null && overdue) {
    warnings.push(`주제·말씀이 아직 없습니다 (D-${SETLIST_DEADLINE_DAYS} 경과)`);
  }
  if (item.cue_count === 0 && overdue) {
    warnings.push(`콘티가 비어 있습니다 (D-${SETLIST_DEADLINE_DAYS} 경과)`);
  }
  if (item.unassigned_count > 0) warnings.push(`편성에 빈 자리 ${item.unassigned_count}개`);
  for (const slot of item.warning_slots) {
    const label = slot.availability_status === 'UNAVAILABLE' ? '불가' : '애매';
    warnings.push(
      `${slot.session_role_name} ${slot.user_name ?? '미정'}님이 '${label}'로 표시함` +
        (slot.availability_note === null ? '' : ` — ${slot.availability_note}`),
    );
  }

  if (warnings.length === 0) {
    return (
      <p className="px-5 pb-4">
        <Badge variant="success">준비 완료</Badge>
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-1.5 px-5 pb-4" aria-label={`D-${days} 예배 확인 사항`}>
      {warnings.map((warning) => (
        <li key={warning} className="flex items-start gap-2 text-sm">
          <span aria-hidden="true" className="text-warning">
            ⚠
          </span>
          <span>{warning}</span>
        </li>
      ))}
    </ul>
  );
}

/** 그 다음 예배들. 카드를 반복하면 D-day의 무게가 흐려져 한 줄로 접는다. */
function UpcomingList({ items, now }: { items: MyAssignment[]; now: Date }) {
  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold text-muted-foreground">그 다음</h2>
      <ul className="flex flex-col gap-1">
        {items.map((item) => (
          <li key={item.praise_id}>
            <Link
              to={`/worship/teams/${item.worship_team_id}/praises/${item.praise_id}`}
              className={cn(
                'flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-lg px-4 py-3 text-sm',
                'border border-[var(--worship-item-border)] bg-[var(--worship-item-bg)]',
                'transition-colors hover:bg-[var(--worship-item-hover-bg)]',
              )}
            >
              <span className="w-14 shrink-0 tabular-nums text-muted-foreground">
                {formatDDay(daysUntil(item.scheduled_at, now))}
              </span>
              <span className="font-medium">{formatSeoulDateTime(item.scheduled_at)}</span>
              <span>{item.title}</span>
              <span className="ml-auto flex gap-1.5">
                {item.cue_count === 0 && <Badge variant="warning">콘티 없음</Badge>}
                {item.unassigned_count > 0 && (
                  <Badge variant="warning">빈 자리 {item.unassigned_count}</Badge>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CalendarPanel({
  year,
  month,
  items,
  availability,
  onShift,
  onCycle,
  selectedDate,
}: {
  year: number;
  month: number;
  items: MyAssignment[];
  availability: Map<string, AvailabilityStatus>;
  onShift: (delta: number) => void;
  onCycle: (date: string, status: AvailabilityStatus | null) => void;
  selectedDate: string | null;
}) {
  return (
    <aside className="flex flex-col gap-3 rounded-xl border border-[var(--worship-item-border)] bg-[var(--worship-panel)] p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">
          <span className="tabular-nums">
            {year}년 {month}월
          </span>
        </h2>
        <div className="flex gap-1">
          <Button type="button" size="sm" variant="ghost" onClick={() => onShift(-1)}>
            ‹<span className="sr-only">이전 달</span>
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => onShift(1)}>
            ›<span className="sr-only">다음 달</span>
          </Button>
        </div>
      </div>

      <ScheduleCalendar
        year={year}
        month={month}
        praises={items}
        availability={availability}
        onCycle={onCycle}
        selectedDate={selectedDate}
      />

      <p className="text-xs text-muted-foreground">
        칸을 누르면 가능 여부가 바뀝니다. 인도자가 이걸 보고 편성을 짜며, 확정은 서로
        이야기해서 정합니다.
      </p>
    </aside>
  );
}
