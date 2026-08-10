import type { ReactNode } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

/*
 * ViewerDialog — 기준 문서: 현암교회-컴포넌트.md §10
 *
 * 주보·악보·갤러리 등 읽기 전용 뷰어의 껍데기.
 * PDF·이미지 뷰어에는 대체 설명과 다운로드 대안을 반드시 제공한다 (§10).
 * 그래서 `alt`와 `downloadUrl`을 선택이 아니라 필수 props로 뒀다.
 */

export type ViewerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** 화면에 띄울 수 없는 사용자를 위한 대체 설명. 필수다. */
  alt: string;
  /** 뷰어를 쓸 수 없을 때의 대안. 필수다. */
  downloadUrl: string;
  downloadLabel?: string;
  children: ReactNode;
};

export function ViewerDialog({
  open,
  onOpenChange,
  title,
  alt,
  downloadUrl,
  downloadLabel = '원본 내려받기',
  children,
}: ViewerDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        <div role="img" aria-label={alt} className="overflow-auto rounded-md border border-border bg-muted">
          {children}
        </div>

        <div className="flex justify-end">
          <Button asChild variant="outline" size="md">
            <a href={downloadUrl} download>
              <Download />
              {downloadLabel}
            </a>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
