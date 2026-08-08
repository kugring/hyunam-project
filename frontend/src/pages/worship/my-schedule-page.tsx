import { useEffect, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { SkeletonStack } from '@/components/ui/skeleton';
import { getAuthMe } from '@/lib/api/resources/auth';
import {
  listAvailability,
  listWorshipTeams,
  type Availability,
  type WorshipTeam,
} from '@/lib/api/resources/worship';
import { cn } from '@/lib/utils';

type Status = Availability['status'];

const CYCLE: Array<Status | null> = [null, 'AVAILABLE', 'MAYBE', 'UNAVAILABLE'];
const LABEL: Record<Status, string> = {
  AVAILABLE: '가능',
  MAYBE: '애매',
  UNAVAILABLE: '불가',
};
const TONE: Record<Status, string> = {
  AVAILABLE: 'bg-success/15 text-success-foreground border-success/40',
  MAYBE: 'bg-warning/15 text-warning-foreground border-warning/40',
  UNAVAILABLE: 'bg-destructive/15 text-destructive-foreground border-destructive/40',
};

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; team: WorshipTeam; marks: Map<string, Availability> };

/**
 * 내 일정 — 월 달력에 가능·애매·불가를 찍는다.
 *
 * 저장은 **월 단위 통째 교체**다. 달력이 그 달 전체를 들고 있으므로
 * 날짜별 부분 갱신보다 어긋날 여지가 적다.
 */
export function WorshipMySchedulePage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [draft, setDraft] = useState<Map<string, Status>>(new Map());

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;

    async function load() {
      try {
        const teams = await listWorshipTeams({ signal });
        const team = teams.data.items[0];
        if (team === undefined) {
          setState({ kind: 'error', message: '소속된 찬양팀이 없습니다.' });
          return;
        }
        // 서버는 팀 전체 가용성을 준다(인도자가 편성 짤 때 쓴다).
        // "내 일정"은 본인 것만 봐야 하므로 여기서 거른다.
        // 안 거르면 같은 날짜에 남의 입력이 내 것을 덮어쓴다.
        const [me, availability] = await Promise.all([
          getAuthMe({ signal }),
          listAvailability(team.id, { year, month }, { signal }),
        ]);
        const mine = availability.data.items.filter((item) => item.user_id === me.data.id);
        const marks = new Map(mine.map((item) => [item.target_date, item]));
        setState({ kind: 'ready', team, marks });
        setDraft(new Map([...marks].map(([date, item]) => [date, item.status])));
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
  }, [year, month]);

  const days = useMemo(() => buildMonthGrid(year, month), [year, month]);

  if (state.kind === 'loading') {
    return (
      <section aria-busy="true">
        <SkeletonStack />
      </section>
    );
  }
  if (state.kind === 'error') {
    return <ErrorState title="내 일정을 불러오지 못했습니다" description={state.message} />;
  }

  function shift(delta: number) {
    const next = new Date(Date.UTC(year, month - 1 + delta, 1));
    setYear(next.getUTCFullYear());
    setMonth(next.getUTCMonth() + 1);
  }

  /** 한 칸을 누르면 미입력 → 가능 → 애매 → 불가 → 미입력으로 돈다. */
  function cycle(date: string) {
    setDraft((prev) => {
      const next = new Map(prev);
      const current = next.get(date) ?? null;
      const index = CYCLE.indexOf(current);
      const value = CYCLE[(index + 1) % CYCLE.length];
      if (value === null) next.delete(date);
      else next.set(date, value);
      return next;
    });
  }

  return (
    <section className="flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-bold">내 일정</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {state.team.name} · 인도자가 이걸 보고 편성을 짭니다. 확정은 서로 이야기해서 정합니다.
        </p>
      </header>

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

      <div className="grid grid-cols-7 gap-1" role="grid" aria-label={`${year}년 ${month}월 가용성`}>
        {['일', '월', '화', '수', '목', '금', '토'].map((label) => (
          <div key={label} className="py-1 text-center text-xs text-muted-foreground">
            {label}
          </div>
        ))}
        {days.map((day) =>
          day === null ? (
            <div key={`pad-${Math.random()}`} />
          ) : (
            <button
              key={day.date}
              type="button"
              onClick={() => cycle(day.date)}
              aria-label={`${day.day}일 ${draft.get(day.date) === undefined ? '미입력' : LABEL[draft.get(day.date)!]}`}
              className={cn(
                // 태블릿에서 손가락으로 찍으므로 칸을 크게 잡는다.
                'flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-lg border p-1',
                'text-sm transition-colors',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                draft.get(day.date) === undefined
                  ? 'border-border text-muted-foreground hover:bg-muted'
                  : TONE[draft.get(day.date)!],
              )}
            >
              <span className="tabular-nums">{day.day}</span>
              {draft.get(day.date) !== undefined && (
                <span className="text-[10px]">{LABEL[draft.get(day.date)!]}</span>
              )}
            </button>
          ),
        )}
      </div>

      <p className="text-sm text-muted-foreground">
        칸을 누르면 <Badge variant="success">가능</Badge> → <Badge variant="warning">애매</Badge> →{' '}
        <Badge variant="destructive">불가</Badge> → 미입력 순으로 바뀝니다.
      </p>
    </section>
  );
}

/** 일요일 시작 월 그리드. 앞은 `null`로 채워 요일을 맞춘다. */
function buildMonthGrid(year: number, month: number): Array<{ date: string; day: number } | null> {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const pad = first.getUTCDay();

  const cells: Array<{ date: string; day: number } | null> = Array.from({ length: pad }, () => null);
  for (let day = 1; day <= lastDay; day += 1) {
    cells.push({
      date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      day,
    });
  }
  return cells;
}
