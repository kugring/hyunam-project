import { useEffect, useId, useState } from 'react';

import { FormDialog } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { SongKeyInput } from '@/components/worship/songs/song-key-input';
import { SongTagInput } from '@/components/worship/songs/song-tag-input';
import type { CreateSongBody, PatchSongBody, Song } from '@/lib/api/resources/songs';

export type SongFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null이면 등록, 있으면 수정(목록 행 데이터만 사용 — 보관 곡 getSong 404 회피) */
  song: Song | null;
  onSubmit: (body: CreateSongBody | PatchSongBody) => Promise<void>;
};

type FormState = {
  title: string;
  artist: string;
  default_key: string;
  tags: string[];
  note: string;
};

const EMPTY: FormState = {
  title: '',
  artist: '',
  default_key: '',
  tags: [],
  note: '',
};

/**
 * 곡 등록·수정. FormDialog의 idempotencyKey는 받되 곡 API에는 전달하지 않는다.
 */
export function SongFormDialog({ open, onOpenChange, song, onSubmit }: SongFormDialogProps) {
  const titleId = useId();
  const artistId = useId();
  const noteId = useId();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [titleError, setTitleError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (song) {
      setForm({
        title: song.title,
        artist: song.artist ?? '',
        default_key: song.default_key ?? '',
        tags: song.tags ?? [],
        note: song.note ?? '',
      });
    } else {
      setForm(EMPTY);
    }
    setTitleError(null);
  }, [open, song]);

  const isEdit = song !== null;

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? '곡 수정' : '곡 등록'}
      description={isEdit ? '목록에 보이는 정보만 수정합니다.' : '교회 공용 곡 카탈로그에 추가합니다.'}
      submitLabel={isEdit ? '저장' : '등록'}
      onSubmit={async (_idempotencyKey) => {
        // Idempotency-Key는 곡 API 계약에 없다. 인자만 버리고 body만 보낸다.
        const title = form.title.trim();
        if (title.length === 0) {
          setTitleError('제목을 입력해 주세요.');
          throw new Error('제목을 입력해 주세요.');
        }
        if (title.length > 200) {
          setTitleError('제목은 200자까지입니다.');
          throw new Error('제목은 200자까지입니다.');
        }
        setTitleError(null);

        const artist = emptyToNull(form.artist.trim());
        const default_key = emptyToNull(form.default_key.trim());
        const note = emptyToNull(form.note.trim());
        const tags = form.tags.length === 0 ? null : form.tags;

        const body: CreateSongBody | PatchSongBody = {
          title,
          artist,
          default_key,
          tags,
          note,
        };
        await onSubmit(body);
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={titleId}>제목</Label>
        <Input
          id={titleId}
          value={form.title}
          invalid={!!titleError}
          maxLength={200}
          required
          autoComplete="off"
          onChange={(e) => {
            setForm((prev) => ({ ...prev, title: e.target.value }));
            if (titleError) setTitleError(null);
          }}
        />
        {titleError ? (
          <p role="alert" className="text-sm text-destructive-text">
            {titleError}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={artistId}>아티스트</Label>
        <Input
          id={artistId}
          value={form.artist}
          maxLength={150}
          autoComplete="off"
          onChange={(e) => setForm((prev) => ({ ...prev, artist: e.target.value }))}
        />
      </div>

      <SongKeyInput
        value={form.default_key}
        onChange={(default_key) => setForm((prev) => ({ ...prev, default_key }))}
      />

      <SongTagInput
        value={form.tags}
        onChange={(tags) => setForm((prev) => ({ ...prev, tags }))}
      />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={noteId}>메모</Label>
        <Textarea
          id={noteId}
          value={form.note}
          maxLength={10000}
          rows={3}
          placeholder="선택"
          onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))}
        />
      </div>
    </FormDialog>
  );
}

function emptyToNull(value: string): string | null {
  return value.length === 0 ? null : value;
}
