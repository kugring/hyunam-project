import { useRef, useState, type ChangeEvent } from 'react';
import { FileUp } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import type { PracticeScorePage } from '@/features/worship/practice-fixtures';

type ScoreEmptyStateProps = {
  title: string;
  /** fixture: 로컬 미리보기. 실 API: POST /files → MANUAL_EDIT source_file_id */
  onFixtureUpload?: (pages: PracticeScorePage[], mimeType: string) => void;
};

/**
 * source_file_id 없는 PracticeItemVersion 빈 상태.
 * 업로드는 FileObject 인프라 재사용(POST /files) 후 버전 생성 — fixture 모드에서는 로컬 미리보기만.
 */
export function ScoreEmptyState({ title, onFixtureUpload }: ScoreEmptyStateProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function onPick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const allowed =
      file.type.startsWith('image/') ||
      file.type === 'application/pdf' ||
      file.type === 'image/svg+xml';
    if (!allowed) {
      toast.error('이미지 또는 PDF만 올릴 수 있습니다.');
      return;
    }

    setBusy(true);
    try {
      if (file.type === 'application/pdf') {
        toast.message('PDF는 실 API(POST /files + MANUAL_EDIT) 연결 후 스트리밍으로 엽니다.', {
          description: '지금은 미리보기용 이미지 업로드를 권장합니다.',
        });
        return;
      }
      const url = URL.createObjectURL(file);
      onFixtureUpload?.(
        [{ page_number: 1, image_url: url }],
        file.type || 'image/png',
      );
      toast.success('악보를 미리보기에 올렸습니다.', {
        description: '실서비스에서는 FileObject 업로드 후 버전 source_file_id로 연결합니다.',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <EmptyState
      className="min-h-0 flex-1 justify-center self-stretch"
      title={`${title} — 악보 없음`}
      description="이 곡에 연결된 악보 파일이 없습니다. 이미지 또는 PDF를 올리면 연습방 버전에 연결됩니다."
      action={
        <div className="flex flex-wrap gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/*,application/pdf,.svg"
            className="sr-only"
            onChange={onPick}
          />
          <Button
            type="button"
            variant="worship"
            size="md"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            <FileUp />
            악보 올리기
          </Button>
        </div>
      }
    />
  );
}
