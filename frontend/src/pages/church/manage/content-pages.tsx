import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { formatEventPeriod } from '@/features/church/content-fixtures';
import {
  CreateBulletinDialog,
  CreateGalleryDialog,
  CreateResourceDialog,
} from '@/pages/church/manage/content-dialogs';
import { PageStatus } from '@/components/feedback/page-status';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTable, type Column } from '@/components/ui/data-table';
import { FormDialog } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Field, FieldRow } from '@/components/worship/field';
import { ManagePageHeader } from '@/pages/church/manage/manage-page-header';
import { cn } from '@/lib/utils';
import { useList } from '@/lib/api/use-list';
import {
  archiveBulletin,
  archiveCommunityPost,
  archiveGallery,
  archiveMedia,
  archiveNotice,
  archiveResourceFile,
  createMedia,
  createNotice,
  isLive,
  listBulletins,
  listCommunityPosts,
  listGalleryAlbums,
  listMedia,
  listNotices,
  listResourceFiles,
  listUsers,
  resourceDownloadUrl,
  type Bulletin,
  type ChurchMedia,
  type ChurchMediaInput,
  type CommunityPost,
  type GalleryRow,
  type Notice,
  type ResourceRow,
} from '@/lib/api/resources/church-admin';

/**
 * 콘텐츠 관리 껍데기.
 *
 * 여섯 화면이 공유하는 건 **머리글·상태·표**지 행 모양이 아니다. 전에는 행 타입까지
 * 하나로 묶었는데 그 타입의 필드 셋 중 둘이 어느 API에도 없었다 — 화면마다 자기 열을
 * 정하게 두는 편이 거짓 열을 만들지 않는다.
 *
 * `create`가 없으면 등록 버튼도 없다. **누르면 "나중에 됩니다" 하는 버튼을 두지 않는다** —
 * 쓸 수 없는 버튼은 없는 버튼보다 나쁘다.
 */
function ContentManagePage<T>({
  title,
  description,
  load,
  columns,
  caption,
  emptyTitle,
  create,
  pending,
  reloadKey = 0,
}: {
  title: string;
  description: string;
  load: (signal: AbortSignal) => Promise<T[]>;
  columns: (reload: () => void) => Column<T>[];
  caption: string;
  emptyTitle: string;
  create?: (props: { open: boolean; onOpenChange: (open: boolean) => void; onCreated: () => void }) => ReactNode;
  /** 등록 라우트가 아직 없는 화면에 그 사실을 적는다. */
  pending?: string;
  reloadKey?: number;
}) {
  const [creating, setCreating] = useState(false);
  const { status, items, error, reload } = useList(load, [reloadKey]);

  return (
    <div className="flex flex-col gap-4">
      <ManagePageHeader
        title={title}
        description={description}
        actions={
          create === undefined ? undefined : (
            <Button type="button" onClick={() => setCreating(true)}>
              등록
            </Button>
          )
        }
      />
      {create?.({ open: creating, onOpenChange: setCreating, onCreated: reload })}

      <PageStatus
        status={status}
        errorDescription={error ?? undefined}
        emptyTitle={emptyTitle}
        forbiddenDescription="이 목록은 관리 권한이 있어야 볼 수 있습니다."
      >
        <DataTable
          caption={caption}
          columns={columns(reload)}
          rows={items}
          rowKey={(row) => (row as { id: string }).id}
        />
      </PageStatus>

      {pending !== undefined && <p className="text-sm text-muted-foreground">{pending}</p>}
      {!isLive() && (
        <p className="text-sm text-muted-foreground">
          지금은 예시 데이터입니다. 등록·보관은 실 서버에 연결해야 처리됩니다.
        </p>
      )}
    </div>
  );
}

/** 표에서 바로 보관한다. 소프트 삭제라 '삭제'가 아니라 '보관'이다. */
function ArchiveButton({
  label,
  archive,
  onDone,
}: {
  label: string;
  archive: () => Promise<unknown>;
  onDone: () => void;
}) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button type="button" size="sm" variant="outline" onClick={() => setAsking(true)}>
        보관
      </Button>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="보관할까요?"
        target={label}
        description="보관하면 공개 목록에서 빠집니다."
        intent="destructive"
        softDelete
        confirmLabel="보관"
        onConfirm={async () => {
          try {
            await archive();
            toast.success('보관했습니다.');
            setAsking(false);
            onDone();
          } catch (error) {
            toast.error(error instanceof Error ? error.message : '보관하지 못했습니다.');
          }
        }}
      />
    </>
  );
}

export function ManageNoticesPage() {
  return (
    <ContentManagePage<Notice>
      title="공지 관리"
      description="교회 공지 등록·보관. 고정한 공지가 목록 맨 위에 옵니다."
      load={listNotices}
      caption="공지 관리"
      emptyTitle="등록된 공지가 없습니다"
      columns={(reload) => [
        { key: 'title', header: '제목', render: (r) => r.title },
        {
          key: 'pinned',
          header: '고정',
          render: (r) =>
            r.is_pinned ? <Badge variant="info">고정</Badge> : <span className="text-muted-foreground">—</span>,
        },
        {
          key: 'actions',
          header: '',
          render: (r) => (
            <ArchiveButton label={r.title} archive={() => archiveNotice(r.id)} onDone={reload} />
          ),
        },
      ]}
      create={(props) => <CreateNoticeDialog {...props} />}
    />
  );
}

export function ManageCommunityPage() {
  return (
    <ContentManagePage<CommunityPost>
      title="자유게시판 관리"
      description="성도가 쓴 글을 보관합니다. 글쓰기는 공개 게시판에서 합니다."
      load={listCommunityPosts}
      caption="자유게시판 관리"
      emptyTitle="등록된 글이 없습니다"
      columns={(reload) => [
        {
          key: 'title',
          header: '제목',
          render: (r) => (
            <Link
              to={`/church/community/${r.id}`}
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              {r.title}
            </Link>
          ),
        },
        {
          key: 'actions',
          header: '',
          render: (r) => (
            <ArchiveButton
              label={r.title}
              archive={() => archiveCommunityPost(r.id)}
              onDone={reload}
            />
          ),
        },
      ]}
    />
  );
}

export function ManageBulletinsPage() {
  return (
    <ContentManagePage<Bulletin>
      title="주보 관리"
      description="주일 주보 파일 목록입니다."
      load={listBulletins}
      caption="주보 관리"
      emptyTitle="등록된 주보가 없습니다"
      columns={(reload) => [
        { key: 'title', header: '제목', render: (r) => r.title },
        { key: 'date', header: '예배일', render: (r) => r.service_date },
        {
          key: 'file',
          header: '파일',
          render: (r) =>
            r.file_id === null ? (
              <span className="text-muted-foreground">—</span>
            ) : (
              <a
                href={resourceDownloadUrl(r.file_id)}
                className="text-primary underline-offset-4 hover:underline"
              >
                내려받기
              </a>
            ),
        },
        {
          key: 'actions',
          header: '',
          render: (r) => (
            <ArchiveButton label={r.title} archive={() => archiveBulletin(r.id)} onDone={reload} />
          ),
        },
      ]}
      create={(props) => <CreateBulletinDialog {...props} />}
    />
  );
}

export function ManageMediaPage() {
  return (
    <ContentManagePage<ChurchMedia>
      title="설교·특별집회 관리"
      description="유튜브 링크나 파일로 설교·특별집회 영상을 등록합니다."
      load={listMedia}
      caption="미디어 관리"
      emptyTitle="등록된 영상이 없습니다"
      columns={(reload) => [
        { key: 'title', header: '제목', render: (r) => r.title },
        {
          key: 'type',
          header: '유형',
          render: (r) => (r.media_type === 'SERMON' ? '설교' : '특별집회'),
        },
        { key: 'date', header: '예배일', render: (r) => r.service_date },
        {
          key: 'actions',
          header: '',
          render: (r) => (
            <ArchiveButton label={r.title} archive={() => archiveMedia(r.id)} onDone={reload} />
          ),
        },
      ]}
      create={(props) => <CreateMediaDialog {...props} />}
    />
  );
}

export function ManageResourcesPage() {
  return (
    <ContentManagePage<ResourceRow>
      title="자료실 관리"
      description="전교인 자료 파일 목록입니다."
      load={listResourceFiles}
      caption="자료실 관리"
      emptyTitle="등록된 자료가 없습니다"
      columns={(reload) => [
        { key: 'title', header: '제목', render: (r) => r.title },
        {
          key: 'file',
          header: '파일',
          render: (r) =>
            r.file_id === null ? (
              <span className="text-muted-foreground">—</span>
            ) : (
              <a
                href={resourceDownloadUrl(r.file_id)}
                className="text-primary underline-offset-4 hover:underline"
              >
                내려받기
              </a>
            ),
        },
        {
          key: 'actions',
          header: '',
          render: (r) => (
            <ArchiveButton
              label={r.title}
              archive={() => archiveResourceFile(r.id)}
              onDone={reload}
            />
          ),
        },
      ]}
      create={(props) => <CreateResourceDialog {...props} />}
    />
  );
}

export function ManageGalleriesPage() {
  return (
    <ContentManagePage<GalleryRow>
      title="갤러리 관리"
      description="앨범 목록입니다."
      load={listGalleryAlbums}
      caption="갤러리 관리"
      emptyTitle="등록된 앨범이 없습니다"
      columns={(reload) => [
        { key: 'title', header: '제목', render: (r) => r.title },
        {
          key: 'date',
          header: '행사일',
          render: (r) => {
            const period = formatEventPeriod(r.event_start_date, r.event_end_date);
            return period === '' ? <span className="text-muted-foreground">—</span> : period;
          },
        },
        { key: 'photos', header: '사진', numeric: true, render: (r) => r.photo_count },
        {
          key: 'actions',
          header: '',
          render: (r) => (
            <ArchiveButton label={r.title} archive={() => archiveGallery(r.id)} onDone={reload} />
          ),
        },
      ]}
      create={(props) => <CreateGalleryDialog {...props} />}
    />
  );
}

function CreateNoticeDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle('');
      setContent('');
      setPinned(false);
    }
  }, [open]);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      context="교회 관리"
      title="공지 등록"
      description="고정한 공지는 목록 맨 위에 남습니다."
      submitLabel="등록"
      onSubmit={async () => {
        const trimmedTitle = title.trim();
        if (trimmedTitle === '') throw new Error('제목을 입력해 주세요.');
        const trimmedContent = content.trim();
        if (trimmedContent === '') throw new Error('내용을 입력해 주세요.');

        await createNotice({ title: trimmedTitle, content: trimmedContent, is_pinned: pinned });
        toast.success('공지를 등록했습니다.');
        onCreated();
      }}
    >
      <div className="flex flex-col gap-4">
        <Field label="제목">
          {(id) => (
            <Input
              id={id}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={250}
              autoFocus
            />
          )}
        </Field>
        <Field label="내용">
          {(id) => (
            <Textarea
              id={id}
              rows={8}
              value={content}
              onChange={(event) => setContent(event.target.value)}
            />
          )}
        </Field>
        <Field label="고정" hint="목록 맨 위에 붙여 둡니다.">
          {(id) => (
            <label className="flex items-center gap-2 text-sm">
              <input
                id={id}
                type="checkbox"
                checked={pinned}
                onChange={(event) => setPinned(event.target.checked)}
                className="size-4"
              />
              맨 위에 고정
            </label>
          )}
        </Field>
      </div>
    </FormDialog>
  );
}

/**
 * 설교·특별집회 등록.
 *
 * 유튜브 링크와 파일 중 하나다. 둘 다 입력받아 두면 어느 쪽이 재생되는지 화면이
 * 말해주지 못하고, 서버도 `source_type` 하나만 본다.
 */
function CreateMediaDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}) {
  const [mediaType, setMediaType] = useState<ChurchMediaInput['media_type']>('SERMON');
  const [title, setTitle] = useState('');
  const [serviceDate, setServiceDate] = useState('');
  const [sourceType, setSourceType] = useState<ChurchMediaInput['source_type']>('YOUTUBE_LINK');
  const [url, setUrl] = useState('');
  const [fileId, setFileId] = useState('');
  const [description, setDescription] = useState('');
  // 설교자는 내부 사역자와 초청 강사 중 하나다. 서버·DB CHECK가 둘 다 채우는 걸 막는다.
  const [preacherKind, setPreacherKind] = useState<'NONE' | 'STAFF' | 'GUEST'>('NONE');
  const [preacherUserId, setPreacherUserId] = useState('');
  const [preacherName, setPreacherName] = useState('');
  const users = useList((signal) => listUsers('ACTIVE', signal), []);

  useEffect(() => {
    if (open) {
      setMediaType('SERMON');
      setTitle('');
      setServiceDate('');
      setSourceType('YOUTUBE_LINK');
      setUrl('');
      setFileId('');
      setDescription('');
      setPreacherKind('NONE');
      setPreacherUserId('');
      setPreacherName('');
    }
  }, [open]);

  const selectClass = cn(
    'h-10 w-full rounded-md border border-input bg-background px-3 text-sm',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
  );
  const youtube = sourceType === 'YOUTUBE_LINK';

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      context="교회 관리"
      title="설교·특별집회 등록"
      description="유튜브 링크나 업로드한 파일 중 하나를 씁니다."
      submitLabel="등록"
      onSubmit={async () => {
        const trimmedTitle = title.trim();
        if (trimmedTitle === '') throw new Error('제목을 입력해 주세요.');
        if (serviceDate === '') throw new Error('예배일을 골라 주세요.');
        const source = (youtube ? url : fileId).trim();
        if (source === '') {
          throw new Error(youtube ? '유튜브 주소를 입력해 주세요.' : '파일 ID를 입력해 주세요.');
        }
        const trimmedDescription = description.trim();
        if (preacherKind === 'STAFF' && preacherUserId === '') {
          throw new Error('설교자를 골라 주세요.');
        }
        if (preacherKind === 'GUEST' && preacherName.trim() === '') {
          throw new Error('초청 강사 이름을 입력해 주세요.');
        }

        await createMedia({
          media_type: mediaType,
          title: trimmedTitle,
          service_date: serviceDate,
          preacher_user_id: preacherKind === 'STAFF' ? preacherUserId : null,
          preacher_name: preacherKind === 'GUEST' ? preacherName.trim() : null,
          source_type: sourceType,
          // 고르지 않은 쪽은 비워 보낸다. 둘 다 채워 보내면 서버가 무엇을 쓰는지 화면이 모른다.
          external_url: youtube ? source : null,
          file_id: youtube ? null : source,
          description: trimmedDescription === '' ? null : trimmedDescription,
        });
        toast.success('등록했습니다.');
        onCreated();
      }}
    >
      <div className="flex flex-col gap-4">
        <FieldRow>
          <Field label="유형">
            {(id) => (
              <select
                id={id}
                value={mediaType}
                onChange={(event) =>
                  setMediaType(event.target.value as ChurchMediaInput['media_type'])
                }
                className={selectClass}
              >
                <option value="SERMON">설교</option>
                <option value="SPECIAL_EVENT">특별집회</option>
              </select>
            )}
          </Field>
          <Field label="예배일">
            {(id) => (
              <Input
                id={id}
                type="date"
                value={serviceDate}
                onChange={(event) => setServiceDate(event.target.value)}
              />
            )}
          </Field>
        </FieldRow>

        <Field label="제목">
          {(id) => (
            <Input id={id} value={title} onChange={(event) => setTitle(event.target.value)} />
          )}
        </Field>

        <Field label="출처">
          {(id) => (
            <select
              id={id}
              value={sourceType}
              onChange={(event) =>
                setSourceType(event.target.value as ChurchMediaInput['source_type'])
              }
              className={selectClass}
            >
              <option value="YOUTUBE_LINK">유튜브 링크</option>
              <option value="FILE">업로드 파일</option>
            </select>
          )}
        </Field>

        {youtube ? (
          <Field label="유튜브 주소">
            {(id) => (
              <Input
                id={id}
                type="url"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
              />
            )}
          </Field>
        ) : (
          <Field label="파일 ID" hint="파일 업로드 화면에서 받은 ID입니다.">
            {(id) => (
              <Input
                id={id}
                inputMode="numeric"
                value={fileId}
                onChange={(event) => setFileId(event.target.value)}
              />
            )}
          </Field>
        )}

        <Field label="설교자" optional>
          {(id) => (
            <select
              id={id}
              value={preacherKind}
              onChange={(event) =>
                setPreacherKind(event.target.value as 'NONE' | 'STAFF' | 'GUEST')
              }
              className={selectClass}
            >
              <option value="NONE">지정 안 함</option>
              <option value="STAFF">우리 교회 사역자</option>
              <option value="GUEST">초청 강사</option>
            </select>
          )}
        </Field>

        {preacherKind === 'STAFF' && (
          <Field label="사역자" hint="이름과 직책은 등록 후 자동으로 따라옵니다.">
            {(id) => (
              <select
                id={id}
                value={preacherUserId}
                onChange={(event) => setPreacherUserId(event.target.value)}
                className={selectClass}
              >
                <option value="">고르세요</option>
                {users.items.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}

        {preacherKind === 'GUEST' && (
          <Field label="초청 강사 이름">
            {(id) => (
              <Input
                id={id}
                value={preacherName}
                onChange={(event) => setPreacherName(event.target.value)}
                placeholder="예: 김은혜 목사"
                maxLength={100}
              />
            )}
          </Field>
        )}

        <Field label="설명" optional>
          {(id) => (
            <Input
              id={id}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="예: 여름 특별집회 첫째 날"
            />
          )}
        </Field>
      </div>
    </FormDialog>
  );
}
