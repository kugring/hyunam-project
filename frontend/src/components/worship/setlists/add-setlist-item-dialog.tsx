import { useEffect, useState } from 'react';
import { FormDialog } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { listSongs, type Song } from '@/lib/api/resources/songs';
import type { CreateChoirSetlistPieceBody } from '@/lib/api/resources/choir-setlists';
import type { CreatePraiseSetlistItemBody } from '@/lib/api/resources/praise-setlists';

type AddSetlistItemDialogProps = {
  kind: 'praise' | 'choir';
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nextSortOrder: number;
  onAdd: (body: CreatePraiseSetlistItemBody | CreateChoirSetlistPieceBody) => Promise<void>;
};

export function AddSetlistItemDialog({
  kind,
  open,
  onOpenChange,
  nextSortOrder,
  onAdd,
}: AddSetlistItemDialogProps) {
  const [songs, setSongs] = useState<Song[]>([]);
  const [songId, setSongId] = useState('');
  const [title, setTitle] = useState('');
  const [key, setKey] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || kind !== 'praise') return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await listSongs({ status: 'ACTIVE', limit: 50 });
        if (cancelled) return;
        setSongs(res.data.items);
        setSongId((prev) => prev || res.data.items[0]?.id || '');
        setLoadError(null);
      } catch {
        if (!cancelled) setLoadError('곡 목록을 불러오지 못했습니다.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [kind, open]);

  useEffect(() => {
    if (open) {
      setTitle('');
      setKey('');
    }
  }, [open]);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={kind === 'praise' ? '곡 추가' : '곡목 추가'}
      description={
        kind === 'praise'
          ? '곡 라이브러리에서 골라 콘티 끝에 붙입니다.'
          : '성가 곡목 제목을 입력해 콘티 끝에 붙입니다.'
      }
      submitLabel="추가"
      onSubmit={async () => {
        if (kind === 'praise') {
          if (!songId) throw new Error('곡을 선택해 주세요.');
          await onAdd({
            song_id: songId,
            sort_order: nextSortOrder,
            performance_key: key.trim() || null,
          });
        } else {
          if (!title.trim()) throw new Error('곡목 제목을 입력해 주세요.');
          await onAdd({
            title: title.trim(),
            sort_order: nextSortOrder,
          });
        }
      }}
    >
      {kind === 'praise' ? (
        <div className="flex flex-col gap-3">
          {loadError ? <p className="text-sm text-destructive-text">{loadError}</p> : null}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="add-song">곡</Label>
            <select
              id="add-song"
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              value={songId}
              onChange={(e) => setSongId(e.target.value)}
              required
            >
              {songs.map((song) => (
                <option key={song.id} value={song.id}>
                  {song.title}
                  {song.default_key ? ` · ${song.default_key}` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="add-key">연주 키 (선택)</Label>
            <Input id="add-key" value={key} onChange={(e) => setKey(e.target.value)} />
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="add-piece-title">곡목</Label>
          <Input
            id="add-piece-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>
      )}
    </FormDialog>
  );
}
