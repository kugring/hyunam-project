import { Link } from 'react-router-dom';
import {
  CHOIRS,
  formatServiceDate,
  PRAISES,
  SETLISTS,
} from '@/worship/worship-fixtures';
import { WorshipPage } from '@/pages/worship/worship-layout';

export function WorshipHomePage() {
  const upcoming = SETLISTS.filter((s) => s.status === 'CONFIRMED').slice(0, 3);

  return (
    <WorshipPage title="Worship" description="접근 가능한 찬양팀·성가대와 다가오는 콘티입니다.">
      <section>
        <h2 className="mb-3 text-lg font-semibold">찬양팀</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {PRAISES.map((org) => (
            <li key={org.id}>
              <Link
                to={`/worship/praises/${org.id}`}
                className="block rounded-lg border border-border px-4 py-3 hover:bg-muted/40"
              >
                <p className="font-medium">{org.name}</p>
                <p className="mt-1 text-sm text-muted-foreground">{org.description}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  구성원 {org.member_count} · 다음 예배 {formatServiceDate(org.next_service)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">성가대</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {CHOIRS.map((org) => (
            <li key={org.id}>
              <Link
                to={`/worship/choirs/${org.id}`}
                className="block rounded-lg border border-border px-4 py-3 hover:bg-muted/40"
              >
                <p className="font-medium">{org.name}</p>
                <p className="mt-1 text-sm text-muted-foreground">{org.description}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  구성원 {org.member_count} · 다음 예배 {formatServiceDate(org.next_service)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">다가오는 콘티</h2>
        <ul className="flex flex-col gap-2">
          {upcoming.map((item) => (
            <li key={item.id}>
              <Link
                to={
                  item.org_id.startsWith('c')
                    ? `/worship/choirs/${item.org_id}/setlists/${item.id}`
                    : `/worship/praises/${item.org_id}/setlists/${item.id}`
                }
                className="flex flex-col gap-1 rounded-lg border border-border px-4 py-3 hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="font-medium">{item.title}</span>
                <span className="text-xs text-muted-foreground">{formatServiceDate(item.service_date)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </WorshipPage>
  );
}
