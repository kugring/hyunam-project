import { PermissionScopeType, type Prisma } from '@prisma/client';

import { WorshipForbiddenError, WorshipInputError, WorshipNotFoundError } from './worship.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const INT32_MIN = -2_147_483_648;
const INT32_MAX = 2_147_483_647;

/** worship 조직 scope는 찬양팀과 성가대뿐이다. */
export type WorshipScopeType = typeof PermissionScopeType.PRAISE | typeof PermissionScopeType.CHOIR;

/**
 * 찬양팀·성가대의 콘티·편성 관리 권한이다.
 * 기술스펙 §9.2·§9.3의 `OrganizationScopeGuard(ORG_MANAGE, PRAISE | CHOIR)`와 같은 판정을
 * 서비스 계층에서 한다. GLOBAL grant는 모든 조직을 포함한다.
 */
export async function requireOrganizationManageGrant(
  transaction: Prisma.TransactionClient,
  actorUserId: bigint,
  scopeType: WorshipScopeType,
  organizationId: bigint,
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
          { scope_type: scopeType, scope_id: organizationId },
        ],
      },
      select: { id: true },
    }),
  ]);
  if (actor === null || grant === null) {
    throw new WorshipForbiddenError('활성 조직 관리 권한이 필요합니다.');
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
    throw new WorshipNotFoundError('활성 찬양팀을 찾을 수 없습니다.');
  }
}

export async function requireActiveChoir(
  transaction: Prisma.TransactionClient,
  choirId: bigint,
): Promise<void> {
  const choir = await transaction.choir.findFirst({
    where: { id: choirId, deleted_at: null },
    select: { id: true },
  });
  if (choir === null) {
    throw new WorshipNotFoundError('활성 성가대를 찾을 수 없습니다.');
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
    throw new WorshipInputError('활성 ServiceOccurrence를 찾을 수 없습니다.');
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
    throw new WorshipInputError('활성 Song을 찾을 수 없습니다.');
  }
}

export async function requireActiveScoreFile(
  transaction: Prisma.TransactionClient,
  fileId: bigint | null,
): Promise<void> {
  if (fileId === null) return;
  validateWorshipId(fileId, 'scoreFileId');
  const file = await transaction.fileObject.findFirst({
    where: { id: fileId, deleted_at: null },
    select: { id: true },
  });
  if (file === null) {
    throw new WorshipInputError('활성 FileObject를 찾을 수 없습니다.');
  }
}

export async function requireActiveWorshipUser(
  transaction: Prisma.TransactionClient,
  userId: bigint,
): Promise<void> {
  const user = await transaction.user.findFirst({
    where: { id: userId, deleted_at: null },
    select: { id: true },
  });
  if (user === null) {
    throw new WorshipInputError('활성 User를 찾을 수 없습니다.');
  }
}

export function validateWorshipId(id: bigint, field: string): void {
  if (typeof id !== 'bigint' || id <= 0n || id > MYSQL_SIGNED_BIGINT_MAX) {
    throw new WorshipInputError(`${field}는 양수 BIGINT여야 합니다.`);
  }
}

export function validateSortOrder(sortOrder: number): number {
  if (!Number.isInteger(sortOrder) || sortOrder < INT32_MIN || sortOrder > INT32_MAX) {
    throw new WorshipInputError('sortOrder는 INT32 범위 정수여야 합니다.');
  }
  return sortOrder;
}

const MIN_DURATION_SECONDS = 1;
const MAX_DURATION_SECONDS = 36_000;

/** null(미정) 또는 1~36000초. 0·음수·상한 초과는 거절한다. */
export function validateDurationSeconds(durationSeconds: number | null): number | null {
  if (durationSeconds === null) return null;
  if (
    !Number.isInteger(durationSeconds) ||
    durationSeconds < MIN_DURATION_SECONDS ||
    durationSeconds > MAX_DURATION_SECONDS
  ) {
    throw new WorshipInputError('durationSeconds는 null이거나 1~36000 정수여야 합니다.');
  }
  return durationSeconds;
}

export function normalizeRequiredText(value: string, field: string, maxLength: number): string {
  if (typeof value !== 'string') {
    throw new WorshipInputError(`${field}는 문자열이어야 합니다.`);
  }
  const normalized = value.trim();
  if (normalized.length === 0 || Array.from(normalized).length > maxLength) {
    throw new WorshipInputError(`${field}는 1~${maxLength}자여야 합니다.`);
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
    throw new WorshipInputError(`${field}는 문자열이거나 null이어야 합니다.`);
  }
  const normalized = value.trim();
  if (normalized.length === 0) {
    throw new WorshipInputError(`${field}는 빈 문자열일 수 없습니다. 비우려면 null을 쓴다.`);
  }
  if (maxLength !== null && Array.from(normalized).length > maxLength) {
    throw new WorshipInputError(`${field}는 ${maxLength}자 이하여야 합니다.`);
  }
  return normalized;
}

export function validateWorshipNow(now: Date): void {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new WorshipInputError('현재 시각이 유효하지 않습니다.');
  }
}

/** Prisma 유일 제약 위반을 도메인 충돌로 옮긴다. 그 밖의 오류는 그대로 올린다. */
export function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
}

/**
 * scope를 묻지 않는 `ORG_MANAGE` 판정.
 *
 * 곡 목록은 특정 조직 소유가 아니다. 어느 조직이든 관리 권한을 가진 사람이면
 * 곡을 등록·수정할 수 있다는 2026-08-05 결정을 옮긴 것이다.
 */
export async function requireAnyOrganizationManageGrant(
  transaction: Prisma.TransactionClient,
  actorUserId: bigint,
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
      },
      select: { id: true },
    }),
  ]);
  if (actor === null || grant === null) {
    throw new WorshipForbiddenError('조직 관리 권한이 필요합니다.');
  }
}

/**
 * 현재 직책 레벨 판정.
 *
 * `identity/positions`의 PositionLevelService는 Nest ForbiddenException을 던지고
 * transaction client를 받지 않아 도메인 서비스에서 쓸 수 없다. 오류 타입이 API 계약이라
 * worship 전용으로 둔다.
 */
export async function requireChurchPositionLevel(
  transaction: Prisma.TransactionClient,
  actorUserId: bigint,
  minimumLevel: number,
): Promise<void> {
  const actor = await transaction.user.findFirst({
    where: { id: actorUserId, deleted_at: null },
    select: { churchPosition: { select: { authority_level: true, deleted_at: true } } },
  });
  // 삭제된 직책은 레벨로 인정하지 않는다. 소프트 삭제가 권한 회수로 이어져야 한다.
  if (
    actor === null ||
    actor.churchPosition.deleted_at !== null ||
    actor.churchPosition.authority_level < minimumLevel
  ) {
    throw new WorshipForbiddenError(`직책 레벨 ${minimumLevel} 이상이 필요합니다.`);
  }
}
