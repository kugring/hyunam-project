import { useId, useState, type KeyboardEvent } from 'react';
import { X } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const TAG_MAX_LENGTH = 50;

export type SongTagInputProps = {
  value: string[];
  onChange: (tags: string[]) => void;
  disabled?: boolean;
  id?: string;
};

/**
 * 곡 태그 입력. Enter 또는 쉼표로 추가. cmdk/command 없이 Input + Badge.
 */
export function SongTagInput({ value, onChange, disabled, id }: SongTagInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  function commit(raw: string) {
    const tag = raw.trim();
    if (tag.length === 0) {
      setDraft('');
      setError(null);
      return;
    }
    if (tag.length > TAG_MAX_LENGTH) {
      setError(`태그는 ${TAG_MAX_LENGTH}자까지입니다.`);
      return;
    }
    if (value.includes(tag)) {
      setDraft('');
      setError(null);
      return;
    }
    onChange([...value, tag]);
    setDraft('');
    setError(null);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      commit(draft.replace(/,/g, ''));
      return;
    }
    if (event.key === 'Backspace' && draft.length === 0 && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={inputId}>태그</Label>
      <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-input bg-card p-2">
        {value.map((tag) => (
          <Badge key={tag} variant="neutral" className="gap-1 pr-1">
            {tag}
            <button
              type="button"
              disabled={disabled}
              aria-label={`${tag} 태그 제거`}
              className="flex size-4 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
              onClick={() => onChange(value.filter((item) => item !== tag))}
            >
              <X className="size-3" />
            </button>
          </Badge>
        ))}
        <Input
          id={inputId}
          value={draft}
          disabled={disabled}
          invalid={!!error}
          placeholder={value.length === 0 ? '태그 입력 후 Enter' : '추가'}
          aria-label="태그 추가"
          className="h-8 min-w-[8rem] flex-1 border-0 bg-transparent px-1 lg:h-9 lg:px-1"
          onChange={(e) => {
            setDraft(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => commit(draft)}
        />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive-text">
          {error}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">Enter 또는 쉼표로 추가합니다. 항목당 최대 50자.</p>
      )}
    </div>
  );
}
