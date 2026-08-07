import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { SetlistLineupReadonly } from '@/components/worship/setlists/setlist-lineup-readonly';
import type { PatchChoirSetlistBody } from '@/lib/api/resources/choir-setlists';
import type { PatchPraiseSetlistBody } from '@/lib/api/resources/praise-setlists';
import type { ChoirSetlist } from '@/lib/api/resources/choir-setlists';
import type { PraiseSetlist } from '@/lib/api/resources/praise-setlists';

type SetlistMetaPaneProps = {
  kind: 'praise' | 'choir';
  orgId: string;
  canManage: boolean;
  praise: PraiseSetlist | null;
  choir: ChoirSetlist | null;
  onSave: (body: PatchPraiseSetlistBody | PatchChoirSetlistBody) => Promise<void>;
  /** 담당 안내 문구를 메타 패널 푸터로 빼는 경우 false */
  showLineupEditHint?: boolean;
};

export function SetlistMetaPane({
  kind,
  orgId,
  canManage,
  praise,
  choir,
  onSave,
  showLineupEditHint = true,
}: SetlistMetaPaneProps) {
  const source = kind === 'praise' ? praise : choir;
  const [title, setTitle] = useState('');
  const [serviceDate, setServiceDate] = useState('');
  const [scripture, setScripture] = useState('');
  const [theme, setTheme] = useState('');
  const [leaderNote, setLeaderNote] = useState('');
  const [note, setNote] = useState('');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!source) return;
    setTitle(source.title);
    setServiceDate(source.service_date);
    if (kind === 'praise' && praise) {
      setScripture(praise.scripture_reference ?? '');
      setTheme(praise.theme ?? '');
      setLeaderNote(praise.leader_note ?? '');
    }
    if (kind === 'choir' && choir) {
      setNote(choir.note ?? '');
    }
  }, [choir, kind, praise, source]);

  if (!source) return null;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!canManage || pending) return;
    setPending(true);
    try {
      if (kind === 'praise') {
        await onSave({
          title: title.trim(),
          service_date: serviceDate,
          scripture_reference: scripture.trim() || null,
          theme: theme.trim() || null,
          leader_note: leaderNote.trim() || null,
        });
      } else {
        await onSave({
          title: title.trim(),
          service_date: serviceDate,
          note: note.trim() || null,
        });
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3" aria-label="콘티 기본 정보">
        <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">기본 정보</h3>
        {canManage ? (
          <form className="flex flex-col gap-3" onSubmit={handleSubmit}>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="setlist-title">제목</Label>
              <Input
                id="setlist-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="setlist-date">예배일</Label>
              <Input
                id="setlist-date"
                type="date"
                value={serviceDate}
                onChange={(e) => setServiceDate(e.target.value)}
                required
                className="tabular-nums"
              />
            </div>
            {kind === 'praise' ? (
              <>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="setlist-scripture">성경 본문</Label>
                  <Input
                    id="setlist-scripture"
                    value={scripture}
                    onChange={(e) => setScripture(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="setlist-theme">주제</Label>
                  <Input id="setlist-theme" value={theme} onChange={(e) => setTheme(e.target.value)} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="setlist-leader-note">리더 메모</Label>
                  <Textarea
                    id="setlist-leader-note"
                    value={leaderNote}
                    onChange={(e) => setLeaderNote(e.target.value)}
                    rows={3}
                  />
                </div>
              </>
            ) : (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="setlist-note">메모</Label>
                <Textarea
                  id="setlist-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={3}
                />
              </div>
            )}
            <Button type="submit" variant="outline" size="sm" disabled={pending}>
              {pending ? '저장 중…' : '메타 저장'}
            </Button>
          </form>
        ) : (
          <dl className="flex flex-col gap-2 text-sm">
            <div>
              <dt className="text-muted-foreground">제목</dt>
              <dd className="font-medium">{source.title}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">예배일</dt>
              <dd className="tabular-nums">{source.service_date}</dd>
            </div>
            {kind === 'praise' && praise ? (
              <>
                <div>
                  <dt className="text-muted-foreground">성경 본문</dt>
                  <dd>{praise.scripture_reference || '—'}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">주제</dt>
                  <dd>{praise.theme || '—'}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">리더 메모</dt>
                  <dd className="whitespace-pre-wrap">{praise.leader_note || '—'}</dd>
                </div>
              </>
            ) : null}
            {kind === 'choir' && choir ? (
              <div>
                <dt className="text-muted-foreground">메모</dt>
                <dd className="whitespace-pre-wrap">{choir.note || '—'}</dd>
              </div>
            ) : null}
          </dl>
        )}
      </section>

      <SetlistLineupReadonly
        kind={kind}
        orgId={orgId}
        serviceDate={source.service_date}
        showEditHint={showLineupEditHint}
      />
    </div>
  );
}
