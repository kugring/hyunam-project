import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  durationToInputValue,
  formatSetlistDuration,
  parseDurationInput,
} from '@/features/worship/format-setlist-duration';
import type { ChoirSetlistPiece, PatchChoirSetlistPieceBody } from '@/lib/api/resources/choir-setlists';
import type {
  PatchPraiseSetlistItemBody,
  PraiseSetlistItem,
} from '@/lib/api/resources/praise-setlists';

type SetlistItemInspectorProps = {
  kind: 'praise' | 'choir';
  canManage: boolean;
  songTitle: string | null;
  praiseItem: PraiseSetlistItem | null;
  choirPiece: ChoirSetlistPiece | null;
  onSave: (id: string, body: PatchPraiseSetlistItemBody | PatchChoirSetlistPieceBody) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
};

export function SetlistItemInspector({
  kind,
  canManage,
  songTitle,
  praiseItem,
  choirPiece,
  onSave,
  onRemove,
}: SetlistItemInspectorProps) {
  const itemId = kind === 'praise' ? praiseItem?.id : choirPiece?.id;
  const [title, setTitle] = useState('');
  const [key, setKey] = useState('');
  const [tempo, setTempo] = useState('');
  const [repeat, setRepeat] = useState('');
  const [note, setNote] = useState('');
  const [durationRaw, setDurationRaw] = useState('');
  const [durationError, setDurationError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (kind === 'praise' && praiseItem) {
      setTitle(songTitle ?? '');
      setKey(praiseItem.performance_key ?? '');
      setTempo(praiseItem.tempo_note ?? '');
      setRepeat(praiseItem.repeat_note ?? '');
      setDurationRaw(durationToInputValue(praiseItem.duration_seconds));
      setDurationError(null);
    } else if (kind === 'choir' && choirPiece) {
      setTitle(choirPiece.title);
      setNote(choirPiece.note ?? '');
      setDurationRaw(durationToInputValue(choirPiece.duration_seconds));
      setDurationError(null);
    }
  }, [choirPiece, kind, praiseItem, songTitle]);

  if (!itemId) {
    return (
      <div className="flex h-40 items-center justify-center px-2 text-center text-sm text-muted-foreground">
        왼쪽 목록에서 항목을 선택하세요.
      </div>
    );
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!canManage || !itemId || pending) return;
    const parsed = parseDurationInput(durationRaw);
    if (parsed === 'invalid') {
      setDurationError('1초~10시간, 또는 m:ss 형식으로 입력하세요. 비우면 미정입니다.');
      return;
    }
    setDurationError(null);
    setPending(true);
    try {
      if (kind === 'praise') {
        await onSave(itemId, {
          performance_key: key.trim() || null,
          tempo_note: tempo.trim() || null,
          repeat_note: repeat.trim() || null,
          duration_seconds: parsed,
        });
      } else {
        await onSave(itemId, {
          title: title.trim(),
          note: note.trim() || null,
          duration_seconds: parsed,
        });
      }
    } finally {
      setPending(false);
    }
  }

  if (!canManage) {
    return (
      <dl className="flex flex-col gap-3 text-sm">
        <div>
          <dt className="text-muted-foreground">제목</dt>
          <dd className="font-medium">
            {kind === 'praise' ? songTitle : choirPiece?.title}
          </dd>
        </div>
        {kind === 'praise' && praiseItem ? (
          <>
            <div>
              <dt className="text-muted-foreground">연주 키</dt>
              <dd>{praiseItem.performance_key || '—'}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">템포</dt>
              <dd>{praiseItem.tempo_note || '—'}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">반복</dt>
              <dd>{praiseItem.repeat_note || '—'}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">소요시간</dt>
              <dd className="tabular-nums">{formatSetlistDuration(praiseItem.duration_seconds)}</dd>
            </div>
          </>
        ) : null}
        {kind === 'choir' && choirPiece ? (
          <>
            <div>
              <dt className="text-muted-foreground">메모</dt>
              <dd className="whitespace-pre-wrap">{choirPiece.note || '—'}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">소요시간</dt>
              <dd className="tabular-nums">{formatSetlistDuration(choirPiece.duration_seconds)}</dd>
            </div>
          </>
        ) : null}
      </dl>
    );
  }

  return (
    <>
      <form className="flex flex-col gap-3" onSubmit={handleSave}>
        {kind === 'praise' ? (
          <>
            <div className="flex flex-col gap-1.5">
              <Label>곡</Label>
              <p className="text-sm font-medium">{songTitle ?? '—'}</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="item-key">연주 키</Label>
              <Input id="item-key" value={key} onChange={(e) => setKey(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="item-tempo">템포 메모</Label>
              <Input id="item-tempo" value={tempo} onChange={(e) => setTempo(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="item-repeat">반복 메모</Label>
              <Textarea
                id="item-repeat"
                value={repeat}
                onChange={(e) => setRepeat(e.target.value)}
                rows={2}
              />
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="piece-title">곡목</Label>
              <Input
                id="piece-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="piece-note">메모</Label>
              <Textarea
                id="piece-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
              />
            </div>
          </>
        )}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="item-duration">소요시간</Label>
          <Input
            id="item-duration"
            value={durationRaw}
            onChange={(e) => setDurationRaw(e.target.value)}
            placeholder="4:30 또는 비워 두면 미정"
            className="tabular-nums"
            invalid={durationError != null}
            aria-describedby={durationError ? 'item-duration-error' : undefined}
          />
          {durationError ? (
            <p id="item-duration-error" className="text-xs text-destructive-text">
              {durationError}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">분:초 또는 초. 비우면 미정.</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="outline" size="sm" disabled={pending}>
            {pending ? '저장 중…' : '항목 저장'}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setConfirmOpen(true)}>
            목록에서 제거
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="항목 제거"
        target={kind === 'praise' ? songTitle ?? undefined : title}
        description="콘티 목록에서 이 항목을 뺍니다. 곡 라이브러리 자체는 지우지 않습니다."
        softDelete
        intent="destructive"
        confirmLabel="제거"
        onConfirm={async () => {
          await onRemove(itemId);
        }}
      />
    </>
  );
}
