import { ChurchMediaSourceType } from '@prisma/client';

import { validateContentId } from './church-content.authorization';
import { ChurchMediaSourceError } from './church-media.errors';

const MAX_EXTERNAL_URL_LENGTH = 1_000;
const ALLOWED_URL_PROTOCOLS = new Set(['http:', 'https:']);

/**
 * CHECK를 만족하는 두 조합만 표현한다.
 * 이 타입을 거치지 않고는 ChurchMedia의 source 컬럼을 쓸 수 없게 만든다.
 */
export type ChurchMediaSource =
  | {
      sourceType: typeof ChurchMediaSourceType.YOUTUBE_LINK;
      externalUrl: string;
      fileId: null;
    }
  | {
      sourceType: typeof ChurchMediaSourceType.FILE;
      externalUrl: null;
      fileId: bigint;
    };

export interface ChurchMediaSourceInput {
  sourceType: ChurchMediaSourceType;
  externalUrl?: string | null;
  fileId?: bigint | null;
}

export interface StoredChurchMediaSource {
  source_type: ChurchMediaSourceType;
  external_url: string | null;
  file_id: bigint | null;
}

export interface ChurchMediaSourcePatch {
  sourceType?: ChurchMediaSourceType;
  externalUrl?: string | null;
  fileId?: bigint | null;
}

export function resolveChurchMediaSource(input: ChurchMediaSourceInput): ChurchMediaSource {
  if (input.sourceType === ChurchMediaSourceType.YOUTUBE_LINK) {
    if (input.fileId !== undefined && input.fileId !== null) {
      throw new ChurchMediaSourceError('YOUTUBE_LINK source는 file_id를 가질 수 없습니다.');
    }
    return {
      sourceType: ChurchMediaSourceType.YOUTUBE_LINK,
      externalUrl: normalizeExternalUrl(input.externalUrl ?? null),
      fileId: null,
    };
  }
  if (input.sourceType === ChurchMediaSourceType.FILE) {
    if (input.externalUrl !== undefined && input.externalUrl !== null) {
      throw new ChurchMediaSourceError('FILE source는 external_url을 가질 수 없습니다.');
    }
    if (input.fileId === undefined || input.fileId === null) {
      throw new ChurchMediaSourceError('FILE source는 file_id가 필요합니다.');
    }
    validateContentId(input.fileId, 'fileId');
    return {
      sourceType: ChurchMediaSourceType.FILE,
      externalUrl: null,
      fileId: input.fileId,
    };
  }
  throw new ChurchMediaSourceError('알 수 없는 source_type입니다.');
}

/**
 * 수정 시 source를 어떻게 바꿀지 결정한다.
 *
 * 부분 수정을 허용하지 않는 이유는 전환 도중 CHECK를 위반하는 조합이 만들어지기 때문이다.
 * source_type만 바꾸고 새 source에 필요한 값을 주지 않으면 거절한다.
 *
 * @returns source를 바꾸지 않으면 null
 */
export function resolveChurchMediaSourceChange(
  current: StoredChurchMediaSource,
  patch: ChurchMediaSourcePatch,
): ChurchMediaSource | null {
  const touchesSource =
    patch.sourceType !== undefined ||
    patch.externalUrl !== undefined ||
    patch.fileId !== undefined;
  if (!touchesSource) return null;

  const targetType = patch.sourceType ?? current.source_type;

  if (targetType === ChurchMediaSourceType.YOUTUBE_LINK) {
    if (patch.fileId !== undefined && patch.fileId !== null) {
      throw new ChurchMediaSourceError('YOUTUBE_LINK source는 file_id를 가질 수 없습니다.');
    }
    const externalUrl =
      patch.externalUrl !== undefined
        ? patch.externalUrl
        : keepIf(current.source_type === ChurchMediaSourceType.YOUTUBE_LINK, current.external_url);
    if (externalUrl === null) {
      throw new ChurchMediaSourceError(
        'YOUTUBE_LINK source로 바꾸려면 external_url을 함께 보내야 합니다.',
      );
    }
    return resolveChurchMediaSource({
      sourceType: ChurchMediaSourceType.YOUTUBE_LINK,
      externalUrl,
    });
  }

  if (patch.externalUrl !== undefined && patch.externalUrl !== null) {
    throw new ChurchMediaSourceError('FILE source는 external_url을 가질 수 없습니다.');
  }
  const fileId =
    patch.fileId !== undefined
      ? patch.fileId
      : keepIf(current.source_type === ChurchMediaSourceType.FILE, current.file_id);
  if (fileId === null) {
    throw new ChurchMediaSourceError('FILE source로 바꾸려면 file_id를 함께 보내야 합니다.');
  }
  return resolveChurchMediaSource({ sourceType: ChurchMediaSourceType.FILE, fileId });
}

function keepIf<T>(sameSource: boolean, value: T | null): T | null {
  return sameSource ? value : null;
}

function normalizeExternalUrl(externalUrl: string | null): string {
  if (externalUrl === null) {
    throw new ChurchMediaSourceError('YOUTUBE_LINK source는 external_url이 필요합니다.');
  }
  if (typeof externalUrl !== 'string') {
    throw new ChurchMediaSourceError('external_url은 문자열이어야 합니다.');
  }
  const normalized = externalUrl.trim();
  if (normalized.length === 0 || normalized.length > MAX_EXTERNAL_URL_LENGTH) {
    throw new ChurchMediaSourceError(
      `external_url은 1~${MAX_EXTERNAL_URL_LENGTH}자여야 합니다.`,
    );
  }
  // 호스트 allowlist는 문서가 정하지 않아 두지 않는다. 절대 http/https URL만 요구한다.
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new ChurchMediaSourceError('external_url은 절대 URL이어야 합니다.');
  }
  if (!ALLOWED_URL_PROTOCOLS.has(parsed.protocol)) {
    throw new ChurchMediaSourceError('external_url은 http 또는 https여야 합니다.');
  }
  return normalized;
}

/**
 * 설교자 판정. source와 같은 "둘 중 하나만" 구조라 나란히 둔다.
 *
 * DB CHECK(`chk_church_media_preacher`)가 최종 방어지만 여기서 먼저 거른다 —
 * DB까지 가면 사용자에게 MySQL 오류 문구가 그대로 나간다.
 *
 * 둘 다 비는 건 허용한다. 설교자를 아직 모르는 영상도 올릴 수 있어야 한다.
 */
export function resolveChurchMediaPreacher(input: {
  preacherUserId?: bigint | null;
  preacherName?: string | null;
}): { preacherUserId: bigint | null; preacherName: string | null } {
  const name =
    input.preacherName === undefined || input.preacherName === null
      ? null
      : input.preacherName.trim();
  const hasName = name !== null && name !== '';
  const hasUser = input.preacherUserId !== undefined && input.preacherUserId !== null;

  if (hasUser && hasName) {
    throw new ChurchMediaSourceError(
      '내부 사역자와 초청 강사 이름 중 하나만 지정할 수 있습니다.',
    );
  }
  if (hasUser) {
    validateContentId(input.preacherUserId as bigint, 'preacherUserId');
    return { preacherUserId: input.preacherUserId as bigint, preacherName: null };
  }
  return { preacherUserId: null, preacherName: hasName ? name : null };
}
