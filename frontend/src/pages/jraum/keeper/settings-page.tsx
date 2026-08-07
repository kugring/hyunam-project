import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { CAFE_SETTINGS, type CafeSettingRow } from '@/features/jraum/keeper-catalog-fixtures';

export function KeeperSettingsPage() {
  const [rows, setRows] = useState<CafeSettingRow[]>(CAFE_SETTINGS);

  function update(key: string, value: string) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, value } : r)));
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">설정</h1>
        <p className="mt-1 text-muted-foreground">CafeSetting fixture · TTS·PIN·충전·주간 무료</p>
      </div>

      <ul className="flex max-w-xl flex-col gap-5">
        {rows.map((r) => {
          const isBool = r.value === 'true' || r.value === 'false';
          return (
            <li key={r.key} className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Label htmlFor={r.key}>{r.label}</Label>
                  <p className="text-sm text-muted-foreground">{r.hint}</p>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">{r.key}</p>
                </div>
                {isBool ? (
                  <Switch
                    id={r.key}
                    checked={r.value === 'true'}
                    onCheckedChange={(c) => update(r.key, c ? 'true' : 'false')}
                  />
                ) : null}
              </div>
              {!isBool && (
                <Input id={r.key} value={r.value} onChange={(e) => update(r.key, e.target.value)} />
              )}
            </li>
          );
        })}
      </ul>

      <Button
        size="md"
        className="self-start"
        onClick={() => toast.success('설정을 저장했습니다. (fixture · P7 연동)')}
      >
        저장
      </Button>
    </div>
  );
}
