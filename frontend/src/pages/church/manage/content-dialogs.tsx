import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FormDialog } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { Field, FieldRow } from '@/components/worship/field';
import {
  createBulletin,
  createGallery,
  createResourceFile,
} from '@/lib/api/resources/church-admin';
import { uploadFile } from '@/lib/api/resources/files';

/**
 * 파일을 올리고 그 id로 등록한다.
 *
 * 두 단계지만 사용자에게는 한 번이다. **업로드 성공 후 등록이 실패하면 주인 없는
 * 파일이 남는다** — 그래도 파일을 남기는 쪽을 택했다. 파일까지 지우면 사용자가
 * 처음부터 다시 올려야 하고, 남은 파일은 `FileObject` 정리로 치울 수 있다.
 *
 * `access_scope`를 `PUBLIC`으로 명시한다. `uploadFile`의 기본값은 악보용
 * `TEAM_MEMBER`라 그대로 쓰면 올린 주보를 아무도 못 본다.
 */
async function uploadForChurch(file: File): Promise<string> {
  const uploaded = await uploadFile(file, { accessScope: 'PUBLIC' });
  return uploaded.data.id;
}

/** 파일 한 개를 받는 입력. 고른 파일 이름을 보여 줘야 무엇을 올리는지 확인할 수 있다. */
function FileField({
  id,
  file,
  onPick,
  accept,
}: {
  id: string;
  file: File | null;
  onPick: (file: File | null) => void;
  accept?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <input
        id={id}
        type="file"
        accept={accept}
        onChange={(event) => onPick(event.target.files?.[0] ?? null)}
        className="text-sm file:mr-3 file:rounded-md file:border file:border-input file:bg-background file:px-3 file:py-1.5 file:text-sm"
      />
      {file !== null && (
        <p className="text-xs text-muted-foreground">
          {file.name} · {Math.round(file.size / 1024).toLocaleString()}KB
        </p>
      )}
    </div>
  );
}

type DialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
};

export function CreateBulletinDialog({ open, onOpenChange, onCreated }: DialogProps) {
  const [title, setTitle] = useState('');
  const [serviceDate, setServiceDate] = useState('');
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    if (open) {
      setTitle('');
      setServiceDate('');
      setFile(null);
    }
  }, [open]);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      context="교회 관리"
      title="주보 등록"
      description="주일 주보 파일을 올립니다."
      submitLabel="등록"
      onSubmit={async () => {
        const trimmedTitle = title.trim();
        if (trimmedTitle === '') throw new Error('제목을 입력해 주세요.');
        if (serviceDate === '') throw new Error('예배일을 골라 주세요.');
        if (file === null) throw new Error('주보 파일을 골라 주세요.');

        await createBulletin({
          title: trimmedTitle,
          service_date: serviceDate,
          file_id: await uploadForChurch(file),
        });
        toast.success('주보를 등록했습니다.');
        onCreated();
      }}
    >
      <div className="flex flex-col gap-4">
        <FieldRow>
          <Field label="제목">
            {(id) => (
              <Input
                id={id}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="예: 2026년 8월 3일 주보"
                maxLength={250}
                autoFocus
              />
            )}
          </Field>
          <Field label="예배일" hint="올린 날이 아니라 그 주보의 예배 날입니다.">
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
        <Field label="주보 파일">
          {(id) => <FileField id={id} file={file} onPick={setFile} accept=".pdf,image/*" />}
        </Field>
      </div>
    </FormDialog>
  );
}

export function CreateResourceDialog({ open, onOpenChange, onCreated }: DialogProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    if (open) {
      setTitle('');
      setCategory('');
      setDescription('');
      setFile(null);
    }
  }, [open]);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      context="교회 관리"
      title="자료 등록"
      description="전교인이 내려받을 자료를 올립니다."
      submitLabel="등록"
      onSubmit={async () => {
        const trimmedTitle = title.trim();
        if (trimmedTitle === '') throw new Error('제목을 입력해 주세요.');
        if (file === null) throw new Error('자료 파일을 골라 주세요.');
        const trimmedCategory = category.trim();
        const trimmedDescription = description.trim();

        await createResourceFile({
          title: trimmedTitle,
          file_id: await uploadForChurch(file),
          category: trimmedCategory === '' ? null : trimmedCategory,
          description: trimmedDescription === '' ? null : trimmedDescription,
        });
        toast.success('자료를 등록했습니다.');
        onCreated();
      }}
    >
      <div className="flex flex-col gap-4">
        <FieldRow>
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
          {/* 분류는 자유 문자열이다. enum으로 묶으면 새 분류를 코드 배포 없이 못 늘린다. */}
          <Field label="분류" optional hint="예: 안내 · 교육">
            {(id) => (
              <Input
                id={id}
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                maxLength={100}
              />
            )}
          </Field>
        </FieldRow>
        <Field label="설명" optional>
          {(id) => (
            <Input
              id={id}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          )}
        </Field>
        <Field label="자료 파일">{(id) => <FileField id={id} file={file} onPick={setFile} />}</Field>
      </div>
    </FormDialog>
  );
}

/**
 * 앨범 등록.
 *
 * 사진은 앨범을 만든 뒤 따로 올린다. 여기서 함께 받으면 사진 수십 장 업로드 중
 * 하나라도 실패했을 때 앨범이 생겼는지 아닌지 알 수 없게 된다.
 */
export function CreateGalleryDialog({ open, onOpenChange, onCreated }: DialogProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  useEffect(() => {
    if (open) {
      setTitle('');
      setDescription('');
      setStartDate('');
      setEndDate('');
    }
  }, [open]);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      context="교회 관리"
      title="앨범 등록"
      description="앨범을 만든 뒤 사진을 올립니다."
      submitLabel="등록"
      onSubmit={async () => {
        const trimmedTitle = title.trim();
        if (trimmedTitle === '') throw new Error('앨범 이름을 입력해 주세요.');
        // 서버와 DB CHECK도 막지만, 여기서 먼저 말해 주는 편이 고치기 쉽다.
        if (startDate === '' && endDate !== '') {
          throw new Error('종료일만 지정할 수 없습니다. 시작일을 골라 주세요.');
        }
        if (startDate !== '' && endDate !== '' && endDate < startDate) {
          throw new Error('종료일이 시작일보다 앞설 수 없습니다.');
        }
        const trimmedDescription = description.trim();

        await createGallery({
          title: trimmedTitle,
          description: trimmedDescription === '' ? null : trimmedDescription,
          event_start_date: startDate === '' ? null : startDate,
          event_end_date: endDate === '' ? null : endDate,
        });
        toast.success('앨범을 만들었습니다.');
        onCreated();
      }}
    >
      <div className="flex flex-col gap-4">
        <Field label="앨범 이름">
          {(id) => (
            <Input
              id={id}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="예: 2026 여름 수련회"
              maxLength={250}
              autoFocus
            />
          )}
        </Field>
        {/* 하루짜리 행사는 시작일만 고른다. 언제인지 모르는 옛 사진이면 둘 다 비운다. */}
        <FieldRow>
          <Field label="시작일" optional>
            {(id) => (
              <Input
                id={id}
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
              />
            )}
          </Field>
          <Field label="종료일" optional hint="여러 날에 걸친 행사일 때만">
            {(id) => (
              <Input
                id={id}
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
              />
            )}
          </Field>
        </FieldRow>
        <Field label="설명" optional>
          {(id) => (
            <Input
              id={id}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          )}
        </Field>
      </div>
    </FormDialog>
  );
}

/** 목록에서 바로 보관. 소프트 삭제라 '삭제'가 아니라 '보관'이다. */
export function ArchiveInlineButton({
  label,
  archive,
  onDone,
}: {
  label: string;
  archive: () => Promise<unknown>;
  onDone: () => void;
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={async () => {
        try {
          await archive();
          toast.success(`'${label}'을(를) 보관했습니다.`);
          onDone();
        } catch (error) {
          toast.error(error instanceof Error ? error.message : '보관하지 못했습니다.');
        }
      }}
    >
      보관
    </Button>
  );
}
