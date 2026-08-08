import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

/*
 * FormDialog — 기준 문서: 현암교회-컴포넌트.md §7.2
 *
 * 등록·수정 모달의 공통 껍데기. ConfirmDialog와 같은 중복 제출 방지와
 * Idempotency-Key 규칙을 공유한다. 폼 내용은 children으로 받는다.
 *
 * 제출 실패 시 다이얼로그를 닫지 않는다. 입력값을 잃지 않아야 다시 시도할 수 있다.
 */

export type FormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * 제목 위 한 줄. **어디에 대고 쓰는 건지**를 말한다 — "청년부 찬양팀 · 8월 9일 주일 3부".
   * 모달은 뒤 화면을 가리므로 맥락이 없으면 무엇에 대한 입력인지 다시 떠올려야 한다.
   */
  context?: ReactNode;
  title: string;
  description?: ReactNode;
  submitLabel?: string;
  cancelLabel?: string;
  children: ReactNode;
  /** 오류를 던지면 다이얼로그가 열린 채 유지된다. */
  onSubmit: (idempotencyKey: string) => void | Promise<void>;
};

export function FormDialog({
  open,
  onOpenChange,
  context,
  title,
  description,
  submitLabel = '저장',
  cancelLabel = '취소',
  children,
  onSubmit,
}: FormDialogProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const keyRef = useRef<string>('');

  useEffect(() => {
    if (open) {
      keyRef.current = crypto.randomUUID();
      setPending(false);
      setError(null);
    }
  }, [open]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      await onSubmit(keyRef.current);
      onOpenChange(false);
    } catch (err) {
      // 닫지 않는다. 사용자가 입력한 내용을 유지한 채 재시도하게 둔다.
      setError(err instanceof Error ? err.message : '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 lg:gap-6">
          <DialogHeader>
            {context && (
              <p className="text-xs font-medium tracking-wide text-muted-foreground">{context}</p>
            )}
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>

          <div className="flex flex-col gap-4">{children}</div>

          {error && (
            <p role="alert" className="rounded-md border border-destructive-border bg-destructive-bg p-3 text-base text-destructive-text">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" size="md" onClick={() => onOpenChange(false)} disabled={pending}>
              {cancelLabel}
            </Button>
            <Button type="submit" size="md" disabled={pending}>
              {pending ? '저장 중…' : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
