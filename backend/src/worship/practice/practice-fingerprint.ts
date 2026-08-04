import { createHash } from 'node:crypto';

/** 스냅샷의 원본이 무엇인지 구분한다. 같은 값이라도 출처가 다르면 다른 fingerprint다. */
export type PracticeSourceKind = 'PRAISE_SETLIST_ITEM' | 'CHOIR_SETLIST_PIECE';

export interface PracticeSourceSnapshot {
  kind: PracticeSourceKind;
  sourceId: bigint;
  title: string;
  artist: string | null;
  sortOrder: number;
  performanceKey: string | null;
  tempoNote: string | null;
  repeatNote: string | null;
  itemNote: string | null;
  fileId: bigint | null;
  /** 파일 내용이 바뀌면 ID가 같아도 다른 fingerprint가 되도록 checksum을 함께 넣는다. */
  fileChecksum: string | null;
}

/**
 * 원본 곡의 현재 상태를 SHA-256 hex로 요약한다.
 *
 * 키 순서를 코드에 고정해 직렬화 순서가 흔들리지 않게 한다. `JSON.stringify`는 객체
 * 리터럴의 삽입 순서를 따르므로 이 배열이 유일한 진실이다. 필드를 더할 때는 반드시
 * 끝에 붙여 기존 fingerprint가 바뀌지 않게 한다.
 */
export function computePracticeSourceFingerprint(snapshot: PracticeSourceSnapshot): string {
  const canonical = [
    ['kind', snapshot.kind],
    ['sourceId', snapshot.sourceId.toString()],
    ['title', snapshot.title],
    ['artist', snapshot.artist],
    ['sortOrder', snapshot.sortOrder],
    ['performanceKey', snapshot.performanceKey],
    ['tempoNote', snapshot.tempoNote],
    ['repeatNote', snapshot.repeatNote],
    ['itemNote', snapshot.itemNote],
    ['fileId', snapshot.fileId === null ? null : snapshot.fileId.toString()],
    ['fileChecksum', snapshot.fileChecksum],
  ];
  return createHash('sha256').update(JSON.stringify(canonical), 'utf8').digest('hex');
}
