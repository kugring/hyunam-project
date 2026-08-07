import { useId } from 'react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const KEY_MAX_LENGTH = 20;

export type SongKeyInputProps = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  id?: string;
  invalid?: boolean;
};

/**
 * 곡 기본 키 입력. 서버는 최대 20자 문자열만 검증한다(음계 enum 없음).
 */
export function SongKeyInput({ value, onChange, disabled, id, invalid }: SongKeyInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={inputId}>키</Label>
      <Input
        id={inputId}
        value={value}
        disabled={disabled}
        invalid={invalid}
        maxLength={KEY_MAX_LENGTH}
        placeholder="예: G, Bb, F#"
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />
      <p className="text-sm text-muted-foreground">선택. 최대 {KEY_MAX_LENGTH}자.</p>
    </div>
  );
}
