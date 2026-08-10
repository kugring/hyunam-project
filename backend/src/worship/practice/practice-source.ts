import { CueKind, type Prisma } from '@prisma/client';

import {
  buildExitSignature,
  buildTrackStepSignature,
  computePracticeSourceFingerprint,
} from './practice-fingerprint';

/**
 * 연습방이 스냅샷하는 원본 곡 한 줄.
 *
 * 방을 열 때와 변경을 비교할 때가 **같은 함수**를 써야 한다. 둘이 갈라지면 열자마자
 * "바뀐 곡 3개"가 뜨는 식으로 어긋난다 — fingerprint는 입력이 한 글자만 달라도 바뀐다.
 */
export interface PracticeSourceCue {
  cueId: bigint;
  title: string;
  artist: string | null;
  sortOrder: number;
  performanceKey: string | null;
  itemNote: string | null;
  fileId: bigint | null;
  fingerprint: string;
}

/**
 * 콘티의 현재 `kind=TRACK` Cue를 스냅샷 형태로 읽는다.
 *
 * 제목·아티스트는 `Song`·`Rendition`에서 오고 악보는 그 출처본의 첫 악보를 쓴다.
 * 멘트·기도(`MOMENT`)는 악보가 없어 대상이 아니다.
 */
export async function loadPracticeSourceCues(
  client: Prisma.TransactionClient,
  setListId: bigint,
): Promise<PracticeSourceCue[]> {
  const cues = await client.cue.findMany({
    where: { set_list_id: setListId, kind: CueKind.TRACK, deleted_at: null },
    orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      sort_order: true,
      performance_key: true,
      note: true,
      exit_type: true,
      exit_key: true,
      exit_note: true,
      song: { select: { primary_title: true } },
      rendition: {
        select: {
          artist: true,
          scores: {
            where: { deleted_at: null },
            orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
            take: 1,
            select: { file: { select: { id: true, checksum: true } } },
          },
        },
      },
      trackSteps: {
        where: { deleted_at: null },
        orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
        select: { label: true, repeat_count: true, part: { select: { code: true } } },
      },
    },
  });

  return cues.map((cue) => {
    const score = cue.rendition?.scores[0] ?? null;
    const trackSteps = cue.trackSteps.map((step) =>
      buildTrackStepSignature({
        partCode: step.part?.code ?? null,
        label: step.label,
        repeatCount: step.repeat_count,
      }),
    );
    const title = cue.song?.primary_title ?? '(제목 없음)';
    const artist = cue.rendition?.artist ?? null;

    return {
      cueId: cue.id,
      title,
      artist,
      sortOrder: cue.sort_order,
      performanceKey: cue.performance_key,
      itemNote: cue.note,
      fileId: score?.file.id ?? null,
      fingerprint: computePracticeSourceFingerprint({
        cueId: cue.id,
        title,
        artist,
        sortOrder: cue.sort_order,
        performanceKey: cue.performance_key,
        itemNote: cue.note,
        exitSignature: buildExitSignature({
          exitType: cue.exit_type,
          exitKey: cue.exit_key,
          exitNote: cue.exit_note,
        }),
        trackSteps,
        fileId: score?.file.id ?? null,
        fileChecksum: score?.file.checksum ?? null,
      }),
    };
  });
}
