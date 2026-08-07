import { Link } from 'react-router-dom';
import {
  CHOIRS,
  formatServiceDate,
  PRAISES,
  SETLISTS,
} from '@/features/worship/worship-fixtures';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/pages/worship/worship-layout';

function setlistHref(orgId: string, setlistId: string) {
  return orgId.startsWith('c')
    ? `/worship/choirs/${orgId}/setlists/${setlistId}`
    : `/worship/praises/${orgId}/setlists/${setlistId}`;
}

function orgName(orgId: string) {
  return (
    PRAISES.find((p) => p.id === orgId)?.name ??
    CHOIRS.find((c) => c.id === orgId)?.name ??
    '팀'
  );
}

export function WorshipHomePage() {
  const upcoming = SETLISTS.filter((s) => s.status === 'CONFIRMED').slice(0, 3);
  const highlight = upcoming[0];
  const rest = upcoming.slice(1);
  const orgs = [...PRAISES, ...CHOIRS];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-7 p-4 lg:gap-8 lg:p-8">
      <header className="flex flex-col gap-1 border-l-4 border-area-worship pl-4">
        <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Worship</h1>
        <p className="text-muted-foreground">콘티와 팀을 바로 엽니다.</p>
      </header>

      <section className="grid gap-3 sm:grid-cols-3" aria-label="빠른 작업">
        <QuickWidget to="/worship/praises" label="찬양팀" action="열기" hint={`${PRAISES.length}팀`} />
        <QuickWidget to="/worship/choirs" label="성가대" action="열기" hint={`${CHOIRS.length}팀`} />
        <QuickWidget
          to={highlight ? setlistHref(highlight.org_id, highlight.id) : '/worship/praises'}
          label="다가오는 콘티"
          action={highlight ? '열기' : '팀으로'}
          hint={highlight ? formatServiceDate(highlight.service_date) : '없음'}
          emphasize
        />
      </section>

      {highlight ? (
        <section className="rounded-2xl bg-secondary/55 px-5 py-5 lg:px-6 lg:py-6">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-area-worship-text">다음 할 일</p>
            <StatusBadge status={highlight.status} />
          </div>
          <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold lg:text-2xl">{highlight.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {orgName(highlight.org_id)} · {formatServiceDate(highlight.service_date)} ·{' '}
                {highlight.item_count}곡
              </p>
            </div>
            <Button size="md" variant="cta" asChild className="shrink-0">
              <Link to={setlistHref(highlight.org_id, highlight.id)}>콘티 열기</Link>
            </Button>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-dashed border-border px-5 py-6 text-sm text-muted-foreground">
          확정된 다가오는 콘티가 없습니다.
        </section>
      )}

      <section className="flex flex-col gap-1">
        <h2 className="mb-1 text-sm font-medium text-muted-foreground">팀</h2>
        <ul className="divide-y divide-border border-y border-border">
          {orgs.map((org) => {
            const to =
              org.kind === 'CHOIR' ? `/worship/choirs/${org.id}` : `/worship/praises/${org.id}`;
            return (
              <li key={org.id}>
                <Link
                  to={to}
                  className="flex flex-col gap-0.5 py-3.5 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <span className="font-medium">{org.name}</span>
                  <span className="flex items-center gap-3 text-sm text-muted-foreground">
                    <span>
                      {org.kind === 'CHOIR' ? '성가대' : '찬양팀'} · {org.member_count}명 · 다음{' '}
                      {formatServiceDate(org.next_service)}
                    </span>
                    <span className="font-medium text-area-worship-text">열기</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {rest.length > 0 ? (
        <section className="flex flex-col gap-1">
          <h2 className="mb-1 text-sm font-medium text-muted-foreground">이어지는 콘티</h2>
          <ul className="divide-y divide-border border-y border-border">
            {rest.map((item) => (
              <li key={item.id}>
                <Link
                  to={setlistHref(item.org_id, item.id)}
                  className="flex flex-col gap-0.5 py-3.5 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <span className="flex items-center gap-2 font-medium">
                    {item.title}
                    <StatusBadge status={item.status} />
                  </span>
                  <span className="flex items-center gap-3 text-sm text-muted-foreground">
                    <span>
                      {orgName(item.org_id)} · {formatServiceDate(item.service_date)}
                    </span>
                    <span className="font-medium text-area-worship-text">열기</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function QuickWidget({
  to,
  label,
  action,
  hint,
  emphasize,
}: {
  to: string;
  label: string;
  action: string;
  hint: string;
  emphasize?: boolean;
}) {
  return (
    <Link
      to={to}
      className={
        emphasize
          ? 'flex flex-col gap-3 rounded-2xl bg-area-worship px-4 py-4 text-primary-foreground transition-opacity hover:opacity-95'
          : 'flex flex-col gap-3 rounded-2xl bg-muted/55 px-4 py-4 transition-colors hover:bg-muted'
      }
    >
      <div className="flex items-start justify-between gap-2">
        <span className={`text-sm font-medium ${emphasize ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>
          {label}
        </span>
        <span className={`text-xs tabular-nums ${emphasize ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
          {hint}
        </span>
      </div>
      <span className={`text-lg font-semibold ${emphasize ? 'text-primary-foreground' : 'text-foreground'}`}>
        {action}
      </span>
    </Link>
  );
}
