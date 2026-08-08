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
import { listMyAssignments, type MyAssignment } from '@/lib/api/resources/worship';
import { cn } from '@/lib/utils';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; items: MyAssignment[] };

/**
 * 워십 홈. **목록이 아니라 할 일 카드다**(재설계 §7.3).
 *
 * 경고는 종류별로 묶지 않고 **시간이 임박한 순서**로 편다.
 * D-1의 빈 자리가 D-20의 빈 콘티보다 급하기 때문이다.
 *
 * 서버가 팀·예배·편성·가용성을 한 번에 모아 준다(`GET /worship/me/assignments`).
 * 예전에는 화면이 세 겹으로 불러 팀·예배 수만큼 호출이 늘었다.
 */
export function WorshipHomePage() {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    listMyAssignments({ signal: controller.signal })
      .then((response) => setState({ kind: 'ready', items: response.data.items }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          kind: 'error',
          message: error instanceof Error ? error.message : '불러오지 못했습니다.',
        });
      });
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

  const now = new Date();

  return (
    <section className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-bold">홈</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          다가오는 순서대로. 콘티는 예배 {SETLIST_DEADLINE_DAYS}일 전에 확정합니다.
        </p>
      </header>

      {state.items.length === 0 ? (
        <EmptyState
          title="다가오는 예배가 없습니다"
          description="인도자가 예배를 만들면 여기에 나타납니다."
        />
      ) : (
        <ul className="flex flex-col gap-4">
          {state.items.map((item) => (
            <li key={item.praise_id}>
              <PraiseCard item={item} days={daysUntil(item.scheduled_at, now)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PraiseCard({ item, days }: { item: MyAssignment; days: number }) {
  return (
    <article
      className={cn(
        'rounded-xl border border-[var(--worship-item-border)] bg-[var(--worship-item-bg)]',
        'p-5 shadow-[var(--shadow-worship-item)]',
      )}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-sm text-muted-foreground">{item.worship_team_name}</p>
          <h2 className="text-lg font-semibold">
            {formatSeoulDateTime(item.scheduled_at)} · {item.title}
          </h2>
        </div>
        {/* D-day가 이 카드에서 가장 큰 글자다 */}
        <p className="text-3xl font-bold tabular-nums">{formatDDay(days)}</p>
      </div>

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

      <WarningList item={item} days={days} />

      <div className="mt-4 flex flex-wrap gap-2">
        <Button asChild size="md" variant="outline">
          <Link to={`/worship/teams/${item.worship_team_id}/praises/${item.praise_id}`}>
            예배 보기
          </Link>
        </Button>
      </div>
    </article>
  );
}

function WarningList({ item, days }: { item: MyAssignment; days: number }) {
  const warnings: string[] = [];
  const overdue = isSetlistOverdue(days);

  if (item.theme === null && item.scripture_reference === null && overdue) {
    warnings.push(`주제·말씀이 아직 없습니다 (D-${SETLIST_DEADLINE_DAYS} 경과)`);
  }
  // 콘티가 비었는지도 서버가 세어 준다. 화면이 콘티를 따로 부르지 않는다.
  if (item.cue_count === 0 && overdue) {
    warnings.push(`콘티가 비어 있습니다 (D-${SETLIST_DEADLINE_DAYS} 경과)`);
  }
  if (item.unassigned_count > 0) {
    warnings.push(`편성에 빈 자리 ${item.unassigned_count}개`);
  }
  for (const slot of item.warning_slots) {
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
