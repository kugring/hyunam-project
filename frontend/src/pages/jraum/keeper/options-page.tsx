import { Badge } from '@/components/ui/badge';
import { formatWon } from '@/lib/format';
import { KEEPER_OPTION_GROUPS } from '@/features/jraum/keeper-catalog-fixtures';

export function KeeperOptionsPage() {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold">옵션</h1>
        <p className="mt-1 text-muted-foreground">그룹·항목·선택 규칙 (fixture)</p>
      </div>

      <ul className="flex flex-col gap-4">
        {KEEPER_OPTION_GROUPS.map((g) => (
          <li key={g.id} className="rounded-lg border border-border bg-card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold">{g.name}</h2>
              {g.required ? <Badge variant="warning">필수</Badge> : <Badge variant="neutral">선택</Badge>}
              <span className="text-sm text-muted-foreground">
                {g.minSelect}~{g.maxSelect}개
              </span>
            </div>
            <ul className="mt-3 flex flex-col gap-2">
              {g.options.map((o) => (
                <li key={o.id} className="flex justify-between gap-3 text-base">
                  <span>{o.name}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {o.priceDelta === 0 ? '추가금 없음' : `+${formatWon(o.priceDelta)}`}
                  </span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
