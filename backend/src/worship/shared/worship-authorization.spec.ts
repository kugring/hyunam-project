import { PermissionScopeType } from '@prisma/client';

import {
  isUniqueViolation,
  normalizeNullableText,
  normalizeRequiredText,
  requireActiveChoir,
  requireActivePraise,
  requireActiveScoreFile,
  requireActiveServiceOccurrence,
  requireActiveSong,
  requireActiveWorshipUser,
  requireOrganizationManageGrant,
  validateSortOrder,
  validateWorshipId,
} from './worship-authorization';
import { WorshipForbiddenError, WorshipInputError, WorshipNotFoundError } from './worship.errors';

const ACTOR_ID = 7n;
const PRAISE_ID = 21n;
const CHOIR_ID = 22n;

function transactionHarness(grant: object | null = { id: 91n }) {
  return {
    user: { findFirst: jest.fn().mockResolvedValue({ id: ACTOR_ID }) },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue(grant) },
    praise: { findFirst: jest.fn().mockResolvedValue({ id: PRAISE_ID }) },
    choir: { findFirst: jest.fn().mockResolvedValue({ id: CHOIR_ID }) },
    serviceOccurrence: { findFirst: jest.fn().mockResolvedValue({ id: 31n }) },
    song: { findFirst: jest.fn().mockResolvedValue({ id: 41n }) },
    fileObject: { findFirst: jest.fn().mockResolvedValue({ id: 51n }) },
  };
}

describe('requireOrganizationManageGrant', () => {
  it('PRAISE scope는 GLOBAL 또는 해당 찬양팀 grant를 함께 조회한다', async () => {
    const transaction = transactionHarness();

    await expect(
      requireOrganizationManageGrant(
        transaction as never,
        ACTOR_ID,
        PermissionScopeType.PRAISE,
        PRAISE_ID,
      ),
    ).resolves.toBeUndefined();
    expect(transaction.userPermissionGrant.findFirst).toHaveBeenCalledWith({
      where: {
        grantee_user_id: ACTOR_ID,
        permission_code: 'ORG_MANAGE',
        deleted_at: null,
        OR: [
          { scope_type: PermissionScopeType.GLOBAL, scope_id: null },
          { scope_type: PermissionScopeType.PRAISE, scope_id: PRAISE_ID },
        ],
      },
      select: { id: true },
    });
  });

  it('CHOIR scope도 같은 방식으로 판정한다', async () => {
    const transaction = transactionHarness();

    await requireOrganizationManageGrant(
      transaction as never,
      ACTOR_ID,
      PermissionScopeType.CHOIR,
      CHOIR_ID,
    );

    expect(transaction.userPermissionGrant.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            { scope_type: PermissionScopeType.GLOBAL, scope_id: null },
            { scope_type: PermissionScopeType.CHOIR, scope_id: CHOIR_ID },
          ],
        }),
      }),
    );
  });

  it('grant가 없으면 거절한다', async () => {
    const transaction = transactionHarness(null);

    await expect(
      requireOrganizationManageGrant(
        transaction as never,
        ACTOR_ID,
        PermissionScopeType.PRAISE,
        PRAISE_ID,
      ),
    ).rejects.toThrow(WorshipForbiddenError);
  });

  it('삭제된 User는 grant가 있어도 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.user.findFirst.mockResolvedValue(null);

    await expect(
      requireOrganizationManageGrant(
        transaction as never,
        ACTOR_ID,
        PermissionScopeType.CHOIR,
        CHOIR_ID,
      ),
    ).rejects.toThrow(WorshipForbiddenError);
  });
});

describe('활성 참조 검증', () => {
  it('삭제된 찬양팀·성가대를 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.praise.findFirst.mockResolvedValue(null);
    transaction.choir.findFirst.mockResolvedValue(null);

    await expect(requireActivePraise(transaction as never, PRAISE_ID)).rejects.toThrow(
      WorshipNotFoundError,
    );
    await expect(requireActiveChoir(transaction as never, CHOIR_ID)).rejects.toThrow(
      WorshipNotFoundError,
    );
  });

  it('nullable 참조는 null이면 조회하지 않는다', async () => {
    const transaction = transactionHarness();

    await expect(
      requireActiveServiceOccurrence(transaction as never, null),
    ).resolves.toBeUndefined();
    await expect(requireActiveScoreFile(transaction as never, null)).resolves.toBeUndefined();
    expect(transaction.serviceOccurrence.findFirst).not.toHaveBeenCalled();
    expect(transaction.fileObject.findFirst).not.toHaveBeenCalled();
  });

  it('삭제된 ServiceOccurrence·Song·FileObject·User를 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.serviceOccurrence.findFirst.mockResolvedValue(null);
    transaction.song.findFirst.mockResolvedValue(null);
    transaction.fileObject.findFirst.mockResolvedValue(null);
    transaction.user.findFirst.mockResolvedValue(null);

    await expect(requireActiveServiceOccurrence(transaction as never, 31n)).rejects.toThrow(
      WorshipInputError,
    );
    await expect(requireActiveSong(transaction as never, 41n)).rejects.toThrow(WorshipInputError);
    await expect(requireActiveScoreFile(transaction as never, 51n)).rejects.toThrow(
      WorshipInputError,
    );
    await expect(requireActiveWorshipUser(transaction as never, 9n)).rejects.toThrow(
      WorshipInputError,
    );
  });
});

describe('입력 검증', () => {
  it('필수 문자열을 trim하고 길이를 검사한다', () => {
    expect(normalizeRequiredText('  제목  ', 'title', 200)).toBe('제목');
    expect(() => normalizeRequiredText('   ', 'title', 200)).toThrow(WorshipInputError);
    expect(() => normalizeRequiredText('가'.repeat(201), 'title', 200)).toThrow(WorshipInputError);
  });

  it('선택 문자열은 null을 허용하되 빈 문자열은 거절한다', () => {
    expect(normalizeNullableText(null, 'note')).toBeNull();
    expect(normalizeNullableText('  메모  ', 'note')).toBe('메모');
    expect(() => normalizeNullableText('  ', 'note')).toThrow(WorshipInputError);
    expect(() => normalizeNullableText('가'.repeat(21), 'performanceKey', 20)).toThrow(
      WorshipInputError,
    );
  });

  it('sortOrder와 ID를 검증한다', () => {
    expect(validateSortOrder(-5)).toBe(-5);
    expect(() => validateSortOrder(1.5)).toThrow(WorshipInputError);
    expect(() => validateSortOrder(2_147_483_648)).toThrow(WorshipInputError);
    expect(() => validateWorshipId(0n, 'praiseId')).toThrow(WorshipInputError);
  });
});

describe('isUniqueViolation', () => {
  it('P2002만 유일 제약 위반으로 본다', () => {
    expect(isUniqueViolation({ code: 'P2002' })).toBe(true);
    expect(isUniqueViolation({ code: 'P2003' })).toBe(false);
    expect(isUniqueViolation(new Error('boom'))).toBe(false);
    expect(isUniqueViolation(null)).toBe(false);
  });
});
