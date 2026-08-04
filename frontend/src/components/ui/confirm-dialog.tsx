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
 * ConfirmDialog
 * 기준 문서: 현암교회-컴포넌트.md §7.2, §8 · 현암교회-화면조립계획.md §11
 *
 * 프로젝트 규칙을 컴포넌트에 담아 화면마다 다시 지키지 않아도 되게 한다.
 *   - destructive 동작은 대상 이름과 결과를 명확히 표시한다.
 *   - 삭제는 소프트 삭제다. 물리 삭제되지 않으며 복원 기한이 없다고 안내한다.
 *   - 중복 제출을 막고 서버 Idempotency-Key와 연동한다.
 */

/** 삭제 안내 고정 문구 (화면조립계획.md §11) */
const SOFT_DELETE_NOTICE = '삭제해도 기록은 남습니다. 복원 기한 없이 보존되며 나중에 되돌릴 수 있습니다.';

export type ConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 무엇에 대한 동작인지. destructive에서는 반드시 채운다. */
  target?: string;
  title: string;
  /** 이 동작의 결과를 한 문장으로. */
  description?: ReactNode;
  intent?: 'default' | 'destructive';
  /** 소프트 삭제 안내 문구를 함께 보여 준다. */
  softDelete?: boolean;
  confirmLabel?: string;
  cancelLabel?: string;
  /**
   * 확인 동작. `idempotencyKey`를 서버 요청 헤더에 그대로 실어 보낸다.
   * 같은 다이얼로그가 열려 있는 동안 키는 바뀌지 않으므로,
   * 네트워크 재시도가 중복 실행이 되지 않는다.
   */
  onConfirm: (idempotencyKey: string) => void | Promise<void>;
};

export function ConfirmDialog({
  open,
  onOpenChange,
  target,
  title,
  description,
  intent = 'default',
  softDelete = false,
  confirmLabel = '확인',
  cancelLabel = '취소',
  onConfirm,
}: ConfirmDialogProps) {
  const [pending, setPending] = useState(false);
  const keyRef = useRef<string>('');

  // 다이얼로그가 열릴 때 키를 한 번만 만든다. 재시도해도 같은 키가 나가야
  // 서버가 중복 요청을 같은 것으로 인식한다.
  useEffect(() => {
    if (open) {
      keyRef.current = crypto.randomUUID();
      setPending(false);
    }
  }, [open]);

  async function handleConfirm() {
    if (pending) return;
    setPending(true);
    try {
      await onConfirm(keyRef.current);
      onOpenChange(false);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent showClose={false} className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {target && <p className="text-base font-semibold text-foreground">{target}</p>}
          {description && <DialogDescription>{description}</DialogDescription>}
          {softDelete && <DialogDescription>{SOFT_DELETE_NOTICE}</DialogDescription>}
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" size="md" onClick={() => onOpenChange(false)} disabled={pending}>
            {cancelLabel}
          </Button>
          <Button
            variant={intent === 'destructive' ? 'destructive' : 'primary'}
            size="md"
            onClick={handleConfirm}
            disabled={pending}
          >
            {pending ? '처리 중…' : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
