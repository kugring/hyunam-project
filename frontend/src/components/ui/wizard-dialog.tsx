import { useEffect, useRef, useState, type ReactNode } from 'react';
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
 * WizardDialog — 기준 문서: 현암교회-컴포넌트.md §7.1, §7.2
 *
 * 조직 생성·콘티 작성 같은 단계형 작성에 쓴다.
 * 진행 상황을 색이나 점만으로 표시하지 않고 "N단계 중 M단계" 문구를 함께 둔다 (§10).
 */

export type WizardStep = {
  title: string;
  description?: ReactNode;
  content: ReactNode;
  /** false면 다음 단계로 넘어갈 수 없다. */
  canProceed?: boolean;
};

export type WizardDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  steps: WizardStep[];
  finishLabel?: string;
  onFinish: (idempotencyKey: string) => void | Promise<void>;
};

export function WizardDialog({
  open,
  onOpenChange,
  title,
  steps,
  finishLabel = '완료',
  onFinish,
}: WizardDialogProps) {
  const [index, setIndex] = useState(0);
  const [pending, setPending] = useState(false);
  const keyRef = useRef<string>('');

  useEffect(() => {
    if (open) {
      setIndex(0);
      setPending(false);
      keyRef.current = crypto.randomUUID();
    }
  }, [open]);

  const step = steps[index];
  const isLast = index === steps.length - 1;
  const blocked = step?.canProceed === false;

  async function handleNext() {
    if (pending || blocked) return;
    if (!isLast) {
      setIndex((i) => i + 1);
      return;
    }
    setPending(true);
    try {
      await onFinish(keyRef.current);
      onOpenChange(false);
    } finally {
      setPending(false);
    }
  }

  if (!step) return null;

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <p className="text-sm text-muted-foreground">
            {title} · {steps.length}단계 중 {index + 1}단계
          </p>
          <DialogTitle>{step.title}</DialogTitle>
          {step.description && <DialogDescription>{step.description}</DialogDescription>}
        </DialogHeader>

        {/* 진행 표시. 문구가 이미 위에 있으므로 여기서는 보조 수단이다. */}
        <div className="flex gap-1" aria-hidden="true">
          {steps.map((s, i) => (
            <span
              key={s.title}
              className={`h-1 flex-1 rounded-full ${i <= index ? 'bg-primary' : 'bg-muted'}`}
            />
          ))}
        </div>

        <div className="flex flex-col gap-4">{step.content}</div>

        <DialogFooter>
          <Button
            variant="outline"
            size="md"
            onClick={() => (index === 0 ? onOpenChange(false) : setIndex((i) => i - 1))}
            disabled={pending}
          >
            {index === 0 ? '취소' : '이전'}
          </Button>
          <Button size="md" onClick={handleNext} disabled={pending || blocked}>
            {pending ? '처리 중…' : isLast ? finishLabel : '다음'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
