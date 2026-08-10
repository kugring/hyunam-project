import { PermissionScopeType, type Prisma } from '@prisma/client';

import { ChurchContentForbiddenError, ChurchContentInputError } from './church-content.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;

export const MEDIA_CREATE_LEVEL = 80;
export const MEDIA_EDIT_OWN_LEVEL = 80;
export const MEDIA_EDIT_ANY_LEVEL = 90;
export const MEDIA_ARCHIVE_LEVEL = 90;
export const MEDIA_RESTORE_LEVEL = 100;

export type MediaPermissionCode =
  | 'MEDIA_UPLOAD'
  | 'MEDIA_EDIT_OWN'
  | 'MEDIA_EDIT_ANY'
  | 'MEDIA_ARCHIVE';

/**
 * 미디어 자료의 쓰기 권한은 현재 직책 레벨 또는 위임 grant 중 하나만 있으면 통과한다.
 * 정책 §9.3이 위임을 직책의 대체 경로로 두기 때문이다.
 * 복원만 requireAuthorityLevel로 직책 단독을 요구한다.
 */
export async function requireMediaAuthority(
  transaction: Prisma.TransactionClient,
  actorUserId: bigint,
  minimumLevel: number,
  permissionCode: MediaPermissionCode,
): Promise<void> {
  const [actor, grant] = await Promise.all([
    findActorWithLevel(transaction, actorUserId),
    findGlobalGrant(transaction, actorUserId, permissionCode),
  ]);
  if (actor === null) {
    throw new ChurchContentForbiddenError('활성 User가 필요합니다.');
  }
  const hasLevel = actor.authorityLevel !== null && actor.authorityLevel >= minimumLevel;
  if (!hasLevel && grant === null) {
    throw new ChurchContentForbiddenError(
      `직책 레벨 ${minimumLevel} 이상 또는 ${permissionCode} 권한이 필요합니다.`,
    );
  }
}

export async function requireAuthorityLevel(
  transaction: Prisma.TransactionClient,
  actorUserId: bigint,
  minimumLevel: number,
): Promise<void> {
  const actor = await findActorWithLevel(transaction, actorUserId);
  if (actor === null || actor.authorityLevel === null || actor.authorityLevel < minimumLevel) {
    throw new ChurchContentForbiddenError(`직책 레벨 ${minimumLevel} 이상이 필요합니다.`);
  }
}

/**
 * 콘텐츠가 새로 연결하는 FileObject는 그 시점에 활성이어야 한다.
 * 이미 연결된 파일이 나중에 삭제되는 것은 막지 않으며 콘텐츠 보관도 파일을 건드리지 않는다.
 */
export async function requireActiveFile(
  transaction: Prisma.TransactionClient,
  fileId: bigint,
): Promise<void> {
  const file = await transaction.fileObject.findFirst({
    where: { id: fileId, deleted_at: null },
    select: { id: true },
  });
  if (file === null) {
    throw new ChurchContentInputError('활성 FileObject를 찾을 수 없습니다.');
  }
}

export function validateContentId(id: bigint, field: string): void {
  if (typeof id !== 'bigint' || id <= 0n || id > MYSQL_SIGNED_BIGINT_MAX) {
    throw new ChurchContentInputError(`${field}는 양수 BIGINT여야 합니다.`);
  }
}

export function normalizeTitle(title: string, maxLength = 250): string {
  if (typeof title !== 'string') {
    throw new ChurchContentInputError('제목은 문자열이어야 합니다.');
  }
  const normalized = title.trim();
  if (normalized.length === 0 || Array.from(normalized).length > maxLength) {
    throw new ChurchContentInputError(`제목은 1~${maxLength}자여야 합니다.`);
  }
  return normalized;
}

export function normalizeOptionalText(
  value: string | null,
  field: string,
  maxLength: number | null = null,
): string | null {
  if (value === null) return null;
  if (typeof value !== 'string') {
    throw new ChurchContentInputError(`${field}는 문자열이거나 null이어야 합니다.`);
  }
  const normalized = value.trim();
  if (normalized.length === 0) {
    throw new ChurchContentInputError(`${field}는 빈 문자열일 수 없습니다. 비우려면 null을 쓴다.`);
  }
  if (maxLength !== null && Array.from(normalized).length > maxLength) {
    throw new ChurchContentInputError(`${field}는 ${maxLength}자 이하여야 합니다.`);
  }
  return normalized;
}

export function validateNow(now: Date): void {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new ChurchContentInputError('현재 시각이 유효하지 않습니다.');
  }
}

const SEOUL_OFFSET_MS = 9 * 60 * 60 * 1_000;
const DAY_MS = 24 * 60 * 60 * 1_000;

/**
 * DATE 컬럼은 시각을 갖지 않는다. Asia/Seoul 기준 날짜를 UTC 자정으로 고정해
 * 서버 지역 시간대에 따라 하루가 밀리지 않게 한다.
 */
export function normalizeServiceDate(serviceDate: Date, field: string): Date {
  if (!(serviceDate instanceof Date) || Number.isNaN(serviceDate.getTime())) {
    throw new ChurchContentInputError(`${field}는 유효한 Date여야 합니다.`);
  }
  const seoulMidnight =
    Math.floor((serviceDate.getTime() + SEOUL_OFFSET_MS) / DAY_MS) * DAY_MS;
  return new Date(seoulMidnight);
}

function findActorWithLevel(
  transaction: Prisma.TransactionClient,
  actorUserId: bigint,
): Promise<{ authorityLevel: number | null } | null> {
  return transaction.user
    .findFirst({
      where: { id: actorUserId, deleted_at: null },
      select: { churchPosition: { select: { authority_level: true, deleted_at: true } } },
    })
    .then((actor) => {
      if (actor === null) return null;
      const position = actor.churchPosition;
      // 직책 관계는 필수지만 직책 행 자체가 삭제될 수 있다. 그때는 레벨로 인정하지 않고
      // grant 경로만 남긴다.
      if (position.deleted_at !== null) return { authorityLevel: null };
      return { authorityLevel: position.authority_level };
    });
}

function findGlobalGrant(
  transaction: Prisma.TransactionClient,
  actorUserId: bigint,
  permissionCode: MediaPermissionCode,
): Promise<{ id: bigint } | null> {
  return transaction.userPermissionGrant.findFirst({
    where: {
      grantee_user_id: actorUserId,
      permission_code: permissionCode,
      scope_type: PermissionScopeType.GLOBAL,
      scope_id: null,
      deleted_at: null,
    },
    select: { id: true },
  });
}
