import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

/*
 * MenuAvailabilityAction — 시안 ⑥의 "비활성화" 자리를 대체한다
 *
 * ⚠️ 시안에는 `비활성화` 체크박스가 있지만 이 프로젝트는 별도 활성 플래그를 두지 않는다.
 *    사용 여부는 오직 `deleted_at`으로 판단한다 (CLAUDE.md 핵심 규칙).
 *    그래서 토글이 아니라 소프트 삭제/복원 동작으로 만들었고,
 *    사용자 문구는 "판매 중지 / 다시 판매"를 쓴다.
 */

export function MenuAvailabilityAction({
  menuName,
  /** deleted_at이 설정돼 있으면 true */
  stopped,
  onStop,
  onResume,
}: {
  menuName: string;
  stopped: boolean;
  onStop: (idempotencyKey: string) => Promise<void> | void;
  onResume: (idempotencyKey: string) => Promise<void> | void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex items-center gap-3">
      <Badge variant={stopped ? 'neutral' : 'success'}>{stopped ? '판매 중지' : '판매 중'}</Badge>

      <Button variant={stopped ? 'outline' : 'destructive'} size="md" onClick={() => setOpen(true)}>
        {stopped ? '다시 판매' : '판매 중지'}
      </Button>

      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        target={menuName}
        intent={stopped ? 'default' : 'destructive'}
        softDelete={!stopped}
        title={stopped ? '이 메뉴를 다시 판매할까요?' : '이 메뉴를 판매 중지할까요?'}
        description={
          stopped
            ? '다시 판매하면 키오스크 메뉴 목록에 나타나고 새 주문을 받을 수 있습니다.'
            : '판매 중지하면 키오스크 메뉴 목록에서 사라지고 새 주문을 받을 수 없습니다. 이미 접수된 주문은 그대로 유지됩니다.'
        }
        confirmLabel={stopped ? '다시 판매' : '판매 중지'}
        onConfirm={stopped ? onResume : onStop}
      />
    </div>
  );
}
