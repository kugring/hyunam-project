import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { SkeletonStack } from '@/components/ui/skeleton';
import {
  daysUntil,
  formatDDay,
  formatSeoulDateTime,
  isSetlistOverdue,
  SETLIST_DEADLINE_DAYS,
} from '@/features/worship/d-day';
import {
  getLineup,
  listPraises,
  listWorshipTeams,
  type Lineup,
  type Praise,
  type WorshipTeam,
} from '@/lib/api/resources/worship';
import { cn } from '@/lib/utils';

type HomeCard = {
  praise: Praise;
  team: WorshipTeam;
  lineup: Lineup | null;
  days: number;
};

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; cards: HomeCard[] };

/**
 * 워십 홈. **목록이 아니라 할 일 카드다**(재설계 §7.3).
 *
 * 경고는 종류별로 묶지 않고 **시간이 임박한 순서**로 편다.
 * D-1의 빈 자리가 D-20의 빈 콘티보다 급하기 때문이다.
 */
export function WorshipHomePage() {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    const now = new Date();

    async function load() {
      try {
        const teams = await listWorshipTeams({ signal: controller.signal });
        const cards: HomeCard[] = [];

        for (const team of teams.data.items) {
          const praises = await listPraises(team.id, { signal: controller.signal });
          for (const praise of praises.data.items) {
            const days = daysUntil(praise.scheduled_at, now);
            if (days < 0) continue; // 지난 예배는 홈에 올리지 않는다
            const lineup = await getLineup(praise.id, { signal: controller.signal }).catch(
              () => null,
            );
            cards.push({ praise, team, lineup: lineup?.data ?? null, days });
          }
        }

        cards.sort((a, b) => a.days - b.days);
        setState({ kind: 'ready', cards });
      } catch (error) {
        if (controller.signal.aborted) return;
        setState({
          kind: 'error',
          message: error instanceof Error ? error.message : '불러오지 못했습니다.',
        });
      }
    }

    void load();
    return () => controller.abort();
  }, []);

  if (state.kind === 'loading') {
    return (
      <section aria-busy="true">
        <h1 className="text-2xl font-bold">홈</h1>
        <div className="mt-6">
          <SkeletonStack />
        </div>
      </section>
    );
  }

  if (state.kind === 'error') {
    return (
      <section>
        <h1 className="text-2xl font-bold">홈</h1>
        <div className="mt-6">
          <ErrorState title="불러오지 못했습니다" description={state.message} />
        </div>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-bold">홈</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          다가오는 순서대로. 콘티는 예배 {SETLIST_DEADLINE_DAYS}일 전에 확정합니다.
        </p>
      </header>

      {state.cards.length === 0 ? (
        <EmptyState
          title="다가오는 예배가 없습니다"
          description="인도자가 예배를 만들면 여기에 나타납니다."
        />
      ) : (
        <ul className="flex flex-col gap-4">
          {state.cards.map((card) => (
            <li key={card.praise.id}>
              <PraiseCard card={card} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PraiseCard({ card }: { card: HomeCard }) {
  const { praise, team, lineup, days } = card;
  const wordMissing = praise.theme === null && praise.scripture_reference === null;
  const overdue = isSetlistOverdue(days);

  return (
    <article
      className={cn(
        'rounded-xl border border-[var(--worship-item-border)] bg-[var(--worship-item-bg)]',
        'p-5 shadow-[var(--shadow-worship-item)]',
      )}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-sm text-muted-foreground">{team.name}</p>
          <h2 className="text-lg font-semibold">
            {formatSeoulDateTime(praise.scheduled_at)} · {praise.title}
          </h2>
        </div>
        {/* D-day가 이 카드에서 가장 큰 글자다 */}
        <p className="text-3xl font-bold tabular-nums">{formatDDay(days)}</p>
      </div>

      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <div className="flex gap-2">
          <dt className="text-muted-foreground">주제</dt>
          <dd>{praise.theme ?? <span className="text-muted-foreground">미정</span>}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-muted-foreground">본문</dt>
          <dd>
            {praise.scripture_reference ?? <span className="text-muted-foreground">미정</span>}
          </dd>
        </div>
      </dl>

      <WarningList
        days={days}
        overdue={overdue}
        wordMissing={wordMissing}
        unassigned={lineup?.unassigned_count ?? 0}
        slots={lineup?.slots ?? []}
      />

      <div className="mt-4 flex flex-wrap gap-2">
        <Button asChild size="md" variant="outline">
          <Link to={`/worship/teams/${team.id}/praises/${praise.id}`}>예배 보기</Link>
        </Button>
      </div>
    </article>
  );
}

function WarningList({
  days,
  overdue,
  wordMissing,
  unassigned,
  slots,
}: {
  days: number;
  overdue: boolean;
  wordMissing: boolean;
  unassigned: number;
  slots: Lineup['slots'];
}) {
  const shaky = slots.filter((slot) => slot.availability_status !== null);
  const warnings: string[] = [];

  if (wordMissing && overdue) {
    warnings.push(`주제·말씀이 아직 없습니다 (D-${SETLIST_DEADLINE_DAYS} 경과)`);
  }
  if (unassigned > 0) {
    warnings.push(`편성에 빈 자리 ${unassigned}개`);
  }
  for (const slot of shaky) {
    const label = slot.availability_status === 'UNAVAILABLE' ? '불가' : '애매';
    warnings.push(
      `${slot.session_role_name} ${slot.user_name ?? '미정'}님이 '${label}'로 표시함` +
        (slot.availability_note === null ? '' : ` — ${slot.availability_note}`),
    );
  }

  if (warnings.length === 0) {
    return (
      <p className="mt-3 text-sm text-muted-foreground">
        <Badge variant="success">준비 완료</Badge>
      </p>
    );
  }

  return (
    <ul className="mt-3 flex flex-col gap-1.5" aria-label={`D-${days} 예배 확인 사항`}>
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
