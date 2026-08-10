import { PermissionScopeType } from '@prisma/client';

import {
  normalizeOptionalText,
  normalizeServiceDate,
  normalizeTitle,
  requireActiveFile,
  requireAuthorityLevel,
  requireMediaAuthority,
  validateContentId,
} from './church-content.authorization';
import { ChurchContentForbiddenError, ChurchContentInputError } from './church-content.errors';

const ACTOR_ID = 7n;

function transactionHarness(authorityLevel: number | null = 80, grant: object | null = null) {
  return {
    user: {
      findFirst: jest.fn().mockResolvedValue(
        authorityLevel === null
          ? null
          : { churchPosition: { authority_level: authorityLevel, deleted_at: null } },
      ),
    },
    userPermissionGrant: { findFirst: jest.fn().mockResolvedValue(grant) },
    fileObject: { findFirst: jest.fn().mockResolvedValue({ id: 51n }) },
  };
}

describe('requireMediaAuthority', () => {
  it('직책 레벨이 충분하면 grant 없이 통과한다', async () => {
    const transaction = transactionHarness(80, null);

    await expect(
      requireMediaAuthority(transaction as never, ACTOR_ID, 80, 'MEDIA_UPLOAD'),
    ).resolves.toBeUndefined();
  });

  it('직책 레벨이 모자라도 위임 grant가 있으면 통과한다', async () => {
    const transaction = transactionHarness(50, { id: 91n });

    await expect(
      requireMediaAuthority(transaction as never, ACTOR_ID, 80, 'MEDIA_UPLOAD'),
    ).resolves.toBeUndefined();
    expect(transaction.userPermissionGrant.findFirst).toHaveBeenCalledWith({
      where: {
        grantee_user_id: ACTOR_ID,
        permission_code: 'MEDIA_UPLOAD',
        scope_type: PermissionScopeType.GLOBAL,
        scope_id: null,
        deleted_at: null,
      },
      select: { id: true },
    });
  });

  it('레벨도 grant도 없으면 거절한다', async () => {
    const transaction = transactionHarness(50, null);

    await expect(
      requireMediaAuthority(transaction as never, ACTOR_ID, 80, 'MEDIA_UPLOAD'),
    ).rejects.toThrow(ChurchContentForbiddenError);
  });

  it('삭제된 User는 grant가 있어도 거절한다', async () => {
    const transaction = transactionHarness(null, { id: 91n });

    await expect(
      requireMediaAuthority(transaction as never, ACTOR_ID, 80, 'MEDIA_UPLOAD'),
    ).rejects.toThrow(ChurchContentForbiddenError);
  });

  it('직책이 삭제됐으면 레벨을 인정하지 않고 grant 경로만 남긴다', async () => {
    const transaction = transactionHarness(100, null);
    transaction.user.findFirst.mockResolvedValue({
      churchPosition: { authority_level: 100, deleted_at: new Date() },
    });

    await expect(
      requireMediaAuthority(transaction as never, ACTOR_ID, 80, 'MEDIA_UPLOAD'),
    ).rejects.toThrow(ChurchContentForbiddenError);

    transaction.userPermissionGrant.findFirst.mockResolvedValue({ id: 91n });
    await expect(
      requireMediaAuthority(transaction as never, ACTOR_ID, 80, 'MEDIA_UPLOAD'),
    ).resolves.toBeUndefined();
  });
});

describe('requireAuthorityLevel', () => {
  it('레벨이 충분하면 통과한다', async () => {
    const transaction = transactionHarness(100, null);

    await expect(
      requireAuthorityLevel(transaction as never, ACTOR_ID, 100),
    ).resolves.toBeUndefined();
  });

  it('grant가 있어도 레벨이 모자라면 거절한다', async () => {
    const transaction = transactionHarness(90, { id: 91n });

    await expect(requireAuthorityLevel(transaction as never, ACTOR_ID, 100)).rejects.toThrow(
      ChurchContentForbiddenError,
    );
    expect(transaction.userPermissionGrant.findFirst).not.toHaveBeenCalled();
  });
});

describe('requireActiveFile', () => {
  it('활성 FileObject만 통과한다', async () => {
    const transaction = transactionHarness();

    await expect(requireActiveFile(transaction as never, 51n)).resolves.toBeUndefined();
    expect(transaction.fileObject.findFirst).toHaveBeenCalledWith({
      where: { id: 51n, deleted_at: null },
      select: { id: true },
    });
  });

  it('삭제된 FileObject는 거절한다', async () => {
    const transaction = transactionHarness();
    transaction.fileObject.findFirst.mockResolvedValue(null);

    await expect(requireActiveFile(transaction as never, 51n)).rejects.toThrow(
      ChurchContentInputError,
    );
  });
});

describe('입력 정규화', () => {
  it('제목을 trim하고 길이를 검사한다', () => {
    expect(normalizeTitle('  주보  ')).toBe('주보');
    expect(() => normalizeTitle('   ')).toThrow(ChurchContentInputError);
    expect(() => normalizeTitle('가'.repeat(251))).toThrow(ChurchContentInputError);
  });

  it('선택 문자열은 null을 허용하되 빈 문자열은 거절한다', () => {
    expect(normalizeOptionalText(null, 'description')).toBeNull();
    expect(normalizeOptionalText('  설명  ', 'description')).toBe('설명');
    expect(() => normalizeOptionalText('   ', 'description')).toThrow(ChurchContentInputError);
    expect(() => normalizeOptionalText('가'.repeat(101), 'category', 100)).toThrow(
      ChurchContentInputError,
    );
  });

  it('service_date를 Asia/Seoul 날짜의 UTC 자정으로 고정한다', () => {
    // 2026-08-04 23:30 KST는 UTC로 08-04 14:30이며 서울 날짜는 08-04다.
    expect(normalizeServiceDate(new Date('2026-08-04T14:30:00.000Z'), 'serviceDate')).toEqual(
      new Date('2026-08-04T00:00:00.000Z'),
    );
    // 2026-08-05 08:00 KST는 UTC로 08-04 23:00이지만 서울 날짜는 08-05다.
    expect(normalizeServiceDate(new Date('2026-08-04T23:00:00.000Z'), 'serviceDate')).toEqual(
      new Date('2026-08-05T00:00:00.000Z'),
    );
  });

  it('유효하지 않은 Date와 ID를 거절한다', () => {
    expect(() => normalizeServiceDate(new Date('nope'), 'serviceDate')).toThrow(
      ChurchContentInputError,
    );
    expect(() => validateContentId(0n, 'fileId')).toThrow(ChurchContentInputError);
    expect(() => validateContentId(-1n, 'fileId')).toThrow(ChurchContentInputError);
  });
});
