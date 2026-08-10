import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { FormDialog } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { SkeletonStack } from '@/components/ui/skeleton';
import { formatDuration, PART_LABELS } from '@/features/worship/cue-labels';
import { formatSeoulDateTime } from '@/features/worship/d-day';
import { addRenditionScore, uploadFile } from '@/lib/api/resources/files';
import {
  addRendition,
  addSongAlias,
  archiveSong,
  deleteSongAlias,
  getSong,
  listSongUsages,
  setPrimaryRendition,
  type SongDetail,
  type SongUsage,
} from '@/lib/api/resources/worship';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; song: SongDetail; usages: SongUsage[] };

const TAG_KIND_LABEL: Record<string, string> = {
  GENRE: '장르',
  MOOD: '분위기',
  USE: '용도',
};

/**
 * 곡 상세.
 *
 * **키는 세 층에서 뜻이 다르다** — 출처본 원키 / 그 악보의 키 / 이번 예배 연주키.
 * 화면에서도 합치지 않고 각자 자리에 둔다.
 */
export function WorshipSongDetailPage() {
  const { songId = '' } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);
  const [addingAlias, setAddingAlias] = useState(false);
  const [addingRendition, setAddingRendition] = useState(false);

  const reload = useCallback(() => setReloadKey((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;

    Promise.all([getSong(songId, { signal }), listSongUsages(songId, { signal })])
      .then(([song, usages]) =>
        setState({ kind: 'ready', song: song.data, usages: usages.data.items }),
      )
      .catch((error: unknown) => {
        if (signal.aborted) return;
        setState({
          kind: 'error',
          message: error instanceof Error ? error.message : '불러오지 못했습니다.',
        });
      });

    return () => controller.abort();
  }, [songId, reloadKey]);

  if (state.kind === 'loading') {
    return (
      <section aria-busy="true">
        <SkeletonStack />
      </section>
    );
  }
  if (state.kind === 'error') {
    return <ErrorState title="곡을 불러오지 못했습니다" description={state.message} />;
  }

  const { song, usages } = state;

  return (
    <section className="flex flex-col gap-6">
      <header>
        <Link to="/worship/songs" className="text-sm text-muted-foreground hover:underline">
          ← 곡
        </Link>
        <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-2xl font-bold">{song.primary_title}</h1>
          {/*
           * '삭제'가 아니라 '보관'이다. 이미 콘티에 들어간 곡을 지우면 지난 예배 기록이
           * 깨지므로 서버도 참조를 건드리지 않는다 — 새 콘티에서 검색되지 않을 뿐이다.
           */}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={async () => {
              try {
                await archiveSong(song.id);
                toast.success(`'${song.primary_title}'을(를) 보관했습니다.`);
                navigate('/worship/songs');
              } catch (error) {
                toast.error(error instanceof Error ? error.message : '보관하지 못했습니다.');
              }
            }}
          >
            보관
          </Button>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">다른 이름</span>
          {song.aliases.length === 0 && (
            <span className="text-sm text-muted-foreground">없음</span>
          )}
          {song.aliases.map((alias) => (
            <span
              key={alias.id}
              className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-sm"
            >
              {alias.title}
              <button
                type="button"
                aria-label={`별칭 '${alias.title}' 제외`}
                className="text-muted-foreground hover:text-destructive-text"
                onClick={async () => {
                  await deleteSongAlias(song.id, alias.id);
                  toast.success(`별칭 '${alias.title}'을(를) 뺐습니다.`);
                  reload();
                }}
              >
                ✕
              </button>
            </span>
          ))}
          <Button type="button" size="sm" variant="outline" onClick={() => setAddingAlias(true)}>
            이름 추가
          </Button>
        </div>
        {song.tags.length > 0 && (
          <p className="mt-3 flex flex-wrap gap-1">
            {song.tags.map((tag) => (
              <Badge key={tag.id} variant="info">
                {TAG_KIND_LABEL[tag.kind] ?? tag.kind} · {tag.name}
              </Badge>
            ))}
          </p>
        )}
      </header>

      <AddAliasDialog
        open={addingAlias}
        onOpenChange={setAddingAlias}
        songId={song.id}
        onDone={reload}
      />
      <AddRenditionDialog
        open={addingRendition}
        onOpenChange={setAddingRendition}
        songId={song.id}
        onDone={reload}
      />

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">출처본</h2>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setAddingRendition(true)}
          >
            출처본 추가
          </Button>
        </div>
        {song.renditions.length === 0 && (
          <EmptyState
            title="출처본이 없습니다"
            description="아티스트·원키·유튜브·악보는 출처본에 붙습니다. 하나 추가해 주세요."
          />
        )}
        <ul className="flex flex-col gap-3">
          {song.renditions.map((rendition) => (
            <li
              key={rendition.id}
              className="rounded-xl border border-[var(--worship-item-border)] bg-[var(--worship-item-bg)] p-4"
            >
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="font-medium">{rendition.artist ?? '(아티스트 미상)'}</span>
                {rendition.is_primary ? (
                  <Badge variant="success">대표</Badge>
                ) : (
                  // 콘티에 곡만 넣고 출처본을 안 고르면 대표 출처본의 악보를 쓴다.
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await setPrimaryRendition(rendition.id);
                      toast.success('대표 출처본을 바꿨습니다.');
                      reload();
                    }}
                  >
                    대표로
                  </Button>
                )}
                {rendition.original_key !== null && (
                  <Badge variant="brand">원키 {rendition.original_key}</Badge>
                )}
                <span className="text-sm text-muted-foreground">
                  {formatDuration(rendition.duration_seconds)}
                </span>
                {rendition.source_note !== null && (
                  <span className="text-xs text-muted-foreground">{rendition.source_note}</span>
                )}
              </div>

              {rendition.youtube_url !== null && (
                <p className="mt-2 text-sm">
                  <a
                    href={rendition.youtube_url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="underline"
                  >
                    참고 영상
                  </a>
                </p>
              )}

              <div className="mt-3">
                <p className="text-xs text-muted-foreground">악보</p>
                <ul className="mt-1 flex flex-wrap items-center gap-2">
                  {rendition.scores.map((score) => (
                    <li key={score.id}>
                      {/* 같은 출처본이라도 키별 악보가 따로 있다 */}
                      <Badge variant="brand">
                        {score.key ?? '키 미표기'}
                        {score.page_count !== null && ` · ${score.page_count}p`}
                      </Badge>
                    </li>
                  ))}
                  <li>
                    <ScoreUpload renditionId={rendition.id} onUploaded={reload} />
                  </li>
                </ul>
              </div>

              {rendition.parts.length > 0 && (
                <p className="mt-3 text-xs text-muted-foreground">
                  구조:{' '}
                  {rendition.parts
                    .map((part) => part.label ?? PART_LABELS[part.code] ?? part.code)
                    .join(' → ')}
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-base font-semibold">이 곡을 부른 예배</h2>
        {usages.length === 0 ? (
          <EmptyState title="아직 기록이 없습니다" description="콘티에 넣으면 쌓입니다." />
        ) : (
          <ul className="flex flex-col gap-2">
            {usages.map((usage) => (
              <li
                key={`${usage.praise_id}-${usage.scheduled_at}`}
                className="rounded-lg border border-border px-4 py-3 text-sm"
              >
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-medium">
                    {formatSeoulDateTime(usage.scheduled_at)} · {usage.praise_title}
                  </span>
                  {usage.performance_key !== null && (
                    <Badge variant="brand">{usage.performance_key}</Badge>
                  )}
                </div>
                {(usage.theme !== null || usage.scripture_reference !== null) && (
                  <p className="mt-1 text-muted-foreground">
                    {usage.theme ?? '주제 미정'}
                    {usage.scripture_reference !== null && ` · ${usage.scripture_reference}`}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}

function AddAliasDialog({
  open,
  onOpenChange,
  songId,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  songId: string;
  onDone: () => void;
}) {
  const [title, setTitle] = useState('');
  useEffect(() => {
    if (open) setTitle('');
  }, [open]);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="다른 이름 추가"
      description="이 이름으로 검색해도 같은 곡이 나옵니다."
      submitLabel="추가"
      onSubmit={async () => {
        const value = title.trim();
        if (value === '') throw new Error('이름을 입력해 주세요.');
        await addSongAlias(songId, { title: value });
        toast.success(`'${value}'을(를) 추가했습니다.`);
        onOpenChange(false);
        onDone();
      }}
    >
      <div>
        <label htmlFor="alias-title" className="mb-1 block text-sm font-medium">
          이름
        </label>
        <Input
          id="alias-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="예: 주 나의 모든 것"
          autoFocus
        />
      </div>
    </FormDialog>
  );
}

/**
 * 출처본 추가.
 *
 * **키는 여기 붙는다.** 같은 곡이라도 마커스와 어노인팅의 키가 다르고, 그걸 곡에 하나로
 * 두면 어느 쪽 키인지 알 수 없다(재설계 D-7).
 */
function AddRenditionDialog({
  open,
  onOpenChange,
  songId,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  songId: string;
  onDone: () => void;
}) {
  const [artist, setArtist] = useState('');
  const [key, setKey] = useState('');
  const [minutes, setMinutes] = useState('');
  const [youtube, setYoutube] = useState('');

  useEffect(() => {
    if (open) {
      setArtist('');
      setKey('');
      setMinutes('');
      setYoutube('');
    }
  }, [open]);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="출처본 추가"
      description="아티스트별로 원키와 악보가 다릅니다."
      submitLabel="추가"
      onSubmit={async () => {
        const parsedMinutes = minutes.trim() === '' ? null : Number(minutes);
        if (parsedMinutes !== null && (!Number.isFinite(parsedMinutes) || parsedMinutes <= 0)) {
          throw new Error('러닝타임은 분 단위 숫자로 넣어 주세요.');
        }
        await addRendition(songId, {
          artist: artist.trim() === '' ? null : artist.trim(),
          original_key: key.trim() === '' ? null : key.trim(),
          duration_seconds: parsedMinutes === null ? null : Math.round(parsedMinutes * 60),
          youtube_url: youtube.trim() === '' ? null : youtube.trim(),
        });
        toast.success('출처본을 추가했습니다.');
        onOpenChange(false);
        onDone();
      }}
    >
      <div className="flex flex-col gap-4">
        <div>
          <label htmlFor="rendition-artist" className="mb-1 block text-sm font-medium">
            아티스트
          </label>
          <Input
            id="rendition-artist"
            value={artist}
            onChange={(event) => setArtist(event.target.value)}
            placeholder="예: 마커스워십"
            autoFocus
          />
        </div>
        <div className="flex flex-wrap gap-4">
          <div className="min-w-32 flex-1">
            <label htmlFor="rendition-key" className="mb-1 block text-sm font-medium">
              원키
            </label>
            <Input
              id="rendition-key"
              value={key}
              onChange={(event) => setKey(event.target.value)}
              placeholder="예: D"
            />
          </div>
          <div className="min-w-32 flex-1">
            <label htmlFor="rendition-minutes" className="mb-1 block text-sm font-medium">
              러닝타임 <span className="font-normal text-muted-foreground">(분)</span>
            </label>
            <Input
              id="rendition-minutes"
              inputMode="decimal"
              value={minutes}
              onChange={(event) => setMinutes(event.target.value)}
              placeholder="예: 5"
            />
          </div>
        </div>
        <div>
          <label htmlFor="rendition-youtube" className="mb-1 block text-sm font-medium">
            참고 영상
          </label>
          <Input
            id="rendition-youtube"
            type="url"
            value={youtube}
            onChange={(event) => setYoutube(event.target.value)}
            placeholder="https://youtu.be/..."
          />
        </div>
      </div>
    </FormDialog>
  );
}

/**
 * 악보 올리기.
 *
 * 두 단계다 — 파일을 올려 `file_id`를 받고, 그걸 출처본 악보로 잇는다. 화면에서는
 * 한 번의 선택으로 보이게 묶는다.
 *
 * 키를 함께 받는다. **같은 출처본에도 키별 악보가 따로 있다** — D키 악보와 G키 악보는
 * 다른 파일이고, 콘티에서 이번 연주키에 맞는 걸 고른다(재설계 D-7).
 */
function ScoreUpload({
  renditionId,
  onUploaded,
}: {
  renditionId: string;
  onUploaded: () => void;
}) {
  const inputId = `score-file-${renditionId}`;
  const keyId = `score-key-${renditionId}`;
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState('');

  async function handle(file: File) {
    setBusy(true);
    try {
      const uploaded = await uploadFile(file, { accessScope: 'TEAM_MEMBER' });
      // 파일만 올리고 잇지 않으면 어디에도 안 붙은 고아 파일이 남는다.
      await addRenditionScore(renditionId, {
        file_id: uploaded.data.id,
        key: key.trim() === '' ? null : key.trim(),
      });
      toast.success(`'${file.name}'을(를) 올렸습니다.`);
      setKey('');
      onUploaded();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '올리지 못했습니다.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-1">
      {/*
       * 키를 파일과 함께 받는다. **같은 출처본에도 키별 악보가 따로 있다** — D키 악보와
       * G키 악보는 다른 파일이고, 콘티가 이번 연주키에 맞는 걸 골라야 한다(D-7).
       * 비워 두면 '키 미표기'로 들어가고 나중에 고칠 수 있다.
       */}
      <label htmlFor={keyId} className="sr-only">
        올릴 악보의 키
      </label>
      <input
        id={keyId}
        value={key}
        onChange={(event) => setKey(event.target.value)}
        placeholder="키"
        size={4}
        className="h-8 w-14 rounded-md border border-input bg-background px-2 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      />
      {/* label이 곧 버튼이다. input[type=file]은 스타일을 못 입혀 감춘다. */}
      <label
        htmlFor={inputId}
        className="inline-flex min-h-8 cursor-pointer items-center rounded-md border border-input px-3 text-xs hover:bg-muted"
      >
        {busy ? '올리는 중…' : '악보 올리기'}
      </label>
      <input
        id={inputId}
        type="file"
        accept="image/*,application/pdf"
        className="sr-only"
        disabled={busy}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // 같은 파일을 다시 고를 수 있도록 값을 비운다. 안 그러면 change가 안 뜬다.
          event.target.value = '';
          if (file !== undefined) void handle(file);
        }}
      />
    </span>
  );
}
