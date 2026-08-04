import { PermissionScopeType, type Prisma } from '@prisma/client';

import {
  WorshipSetlistForbiddenError,
  WorshipSetlistInputError,
  WorshipSetlistNotFoundError,
} from './worship-setlist.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const INT32_MIN = -2_147_483_648;
const INT32_MAX = 2_147_483_647;

/**
 * 찬양팀 콘티·편성 관리 권한이다.
 * 기술스펙 §9.2의 `OrganizationScopeGuard(ORG_MANAGE, PRAISE)`와 같은 판정을 서비스 계층에서 한다.
 * GLOBAL grant는 모든 조직을 포함한다.
 */
export async function requirePraiseManageGrant(
  transaction: Prisma.TransactionClient,
  actorUserId: bigint,
  praiseId: bigint,
): Promise<void> {
  const [actor, grant] = await Promise.all([
    transaction.user.findFirst({
      where: { id: actorUserId, deleted_at: null },
      select: { id: true },
    }),
    transaction.userPermissionGrant.findFirst({
      where: {
        grantee_user_id: actorUserId,
        permission_code: 'ORG_MANAGE',
        deleted_at: null,
        OR: [
          { scope_type: PermissionScopeType.GLOBAL, scope_id: null },
          { scope_type: PermissionScopeType.PRAISE, scope_id: praiseId },
        ],
      },
      select: { id: true },
    }),
  ]);
  if (actor === null || grant === null) {
    throw new WorshipSetlistForbiddenError('활성 찬양팀 관리 권한이 필요합니다.');
  }
}

export async function requireActivePraise(
  transaction: Prisma.TransactionClient,
  praiseId: bigint,
): Promise<void> {
  const praise = await transaction.praise.findFirst({
    where: { id: praiseId, deleted_at: null },
    select: { id: true },
  });
  if (praise === null) {
    throw new WorshipSetlistNotFoundError('활성 찬양팀을 찾을 수 없습니다.');
  }
}

// 참조 검증은 nullable 컬럼을 그대로 받아 null이면 통과시킨다.
export async function requireActiveServiceOccurrence(
  transaction: Prisma.TransactionClient,
  serviceOccurrenceId: bigint | null,
): Promise<void> {
  if (serviceOccurrenceId === null) return;
  validateWorshipId(serviceOccurrenceId, 'serviceOccurrenceId');
  const occurrence = await transaction.serviceOccurrence.findFirst({
    where: { id: serviceOccurrenceId, deleted_at: null },
    select: { id: true },
  });
  if (occurrence === null) {
    throw new WorshipSetlistInputError('활성 ServiceOccurrence를 찾을 수 없습니다.');
  }
}

export async function requireActiveSong(
  transaction: Prisma.TransactionClient,
  songId: bigint,
): Promise<void> {
  validateWorshipId(songId, 'songId');
  const song = await transaction.song.findFirst({
    where: { id: songId, deleted_at: null },
    select: { id: true },
  });
  if (song === null) {
    throw new WorshipSetlistInputError('활성 Song을 찾을 수 없습니다.');
  }
}

export async function requireActiveScoreFile(
  transaction: Prisma.TransactionClient,
  fileId: bigint | null,
): Promise<void> {
  if (fileId === null) return;
  validateWorshipId(fileId, 'sourceScoreFileId');
  const file = await transaction.fileObject.findFirst({
    where: { id: fileId, deleted_at: null },
    select: { id: true },
  });
  if (file === null) {
    throw new WorshipSetlistInputError('활성 FileObject를 찾을 수 없습니다.');
  }
}

export function validateWorshipId(id: bigint, field: string): void {
  if (typeof id !== 'bigint' || id <= 0n || id > MYSQL_SIGNED_BIGINT_MAX) {
    throw new WorshipSetlistInputError(`${field}는 양수 BIGINT여야 합니다.`);
  }
}

export function validateSortOrder(sortOrder: number): number {
  if (!Number.isInteger(sortOrder) || sortOrder < INT32_MIN || sortOrder > INT32_MAX) {
    throw new WorshipSetlistInputError('sortOrder는 INT32 범위 정수여야 합니다.');
  }
  return sortOrder;
}

export function normalizeRequiredText(value: string, field: string, maxLength: number): string {
  if (typeof value !== 'string') {
    throw new WorshipSetlistInputError(`${field}는 문자열이어야 합니다.`);
  }
  const normalized = value.trim();
  if (normalized.length === 0 || Array.from(normalized).length > maxLength) {
    throw new WorshipSetlistInputError(`${field}는 1~${maxLength}자여야 합니다.`);
  }
  return normalized;
}

export function normalizeNullableText(
  value: string | null,
  field: string,
  maxLength: number | null = null,
): string | null {
  if (value === null) return null;
  if (typeof value !== 'string') {
    throw new WorshipSetlistInputError(`${field}는 문자열이거나 null이어야 합니다.`);
  }
  const normalized = value.trim();
  if (normalized.length === 0) {
    throw new WorshipSetlistInputError(`${field}는 빈 문자열일 수 없습니다. 비우려면 null을 쓴다.`);
  }
  if (maxLength !== null && Array.from(normalized).length > maxLength) {
    throw new WorshipSetlistInputError(`${field}는 ${maxLength}자 이하여야 합니다.`);
  }
  return normalized;
}

export function validateWorshipNow(now: Date): void {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new WorshipSetlistInputError('현재 시각이 유효하지 않습니다.');
  }
}

/** Prisma 유일 제약 위반을 도메인 충돌로 옮긴다. 그 밖의 오류는 그대로 올린다. */
export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002'
  );
}
