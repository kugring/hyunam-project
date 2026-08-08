import { createHash } from 'node:crypto';

/**
 * 스냅샷의 원본 상태. 성가대 통합(D-1)으로 출처가 `Cue` 하나가 되어
 * 구 `kind`(PRAISE_SETLIST_ITEM | CHOIR_SETLIST_PIECE) 구분이 사라졌다.
 *
 * 구 `tempoNote`·`repeatNote`는 `TrackStep` 진행표로 대체됐다. 진행표는
 * 줄 단위라 문자열 하나로 요약할 수 없어 정규화한 배열을 넣는다.
 */
export interface PracticeSourceSnapshot {
  cueId: bigint;
  title: string;
  artist: string | null;
  sortOrder: number;
  performanceKey: string | null;
  itemNote: string | null;
  /** `Cue.exit_type`·`exit_key`·`exit_note`를 합친 넘김 약속 */
  exitSignature: string;
  /** 진행표 줄을 `part|label×repeat` 형태로 순서대로 편 것 */
  trackSteps: string[];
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
    ['cueId', snapshot.cueId.toString()],
    ['title', snapshot.title],
    ['artist', snapshot.artist],
    ['sortOrder', snapshot.sortOrder],
    ['performanceKey', snapshot.performanceKey],
    ['itemNote', snapshot.itemNote],
    ['exitSignature', snapshot.exitSignature],
    ['trackSteps', snapshot.trackSteps],
    ['fileId', snapshot.fileId === null ? null : snapshot.fileId.toString()],
    ['fileChecksum', snapshot.fileChecksum],
  ];
  return createHash('sha256').update(JSON.stringify(canonical), 'utf8').digest('hex');
}

/** 넘김 약속을 한 문자열로 접는다. 셋 중 하나만 바뀌어도 fingerprint가 달라진다. */
export function buildExitSignature(input: {
  exitType: string;
  exitKey: string | null;
  exitNote: string | null;
}): string {
  return [input.exitType, input.exitKey ?? '', input.exitNote ?? ''].join('|');
}

/** 진행표 한 줄을 `part|label×repeat`로 편다. 순서가 곧 진행 순서라 배열 순서를 지킨다. */
export function buildTrackStepSignature(input: {
  partCode: string | null;
  label: string | null;
  repeatCount: number;
}): string {
  return `${input.partCode ?? ''}|${input.label ?? ''}x${input.repeatCount}`;
}
