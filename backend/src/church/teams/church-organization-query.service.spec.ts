import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { DepartmentCategory, PermissionScopeType } from '@prisma/client';

import { encodeCursor } from '@/common/http';
import type { PermissionGrantService } from '@/identity/auth';

import { ChurchOrganizationQueryService } from './church-organization-query.service';

describe('ChurchOrganizationQueryService', () => {
  function service(overrides: {
    prisma?: Record<string, unknown>;
    grants?: Partial<PermissionGrantService>;
  } = {}) {
    const prisma = {
      department: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      other: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      departmentMember: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      otherMember: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      userPermissionGrant: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      ...overrides.prisma,
    };
    const permissionGrantService = {
      hasOrganizationCreationGrant: jest.fn().mockResolvedValue(true),
      hasOrganizationManagementGrant: jest.fn().mockResolvedValue(true),
      ...overrides.grants,
    } as unknown as PermissionGrantService;
    return {
      service: new ChurchOrganizationQueryService(prisma as never, permissionGrantService),
      prisma,
      permissionGrantService,
    };
  }

  it('부서 목록은 sort_order·id 커서를 쓴다', async () => {
    const { service: query, prisma } = service({
      prisma: {
        department: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 2n,
              team_id: 20n,
              name: '교육부',
              category: DepartmentCategory.CHURCH_SCHOOL,
              description: null,
              contact: null,
              sort_order: 1,
            },
            {
              id: 3n,
              team_id: 21n,
              name: '선교부',
              category: DepartmentCategory.MISSION,
              description: null,
              contact: null,
              sort_order: 1,
            },
          ]),
        },
      },
    });
    const page = await query.listDepartments({ actorUserId: 1n, limit: 1 });
    expect(page.items).toHaveLength(1);
    expect(page.page_info.next_cursor).toBe(encodeCursor(['1', '2']));
    expect(prisma.department.findMany).toHaveBeenCalled();
  });

  it('GLOBAL 권한이 없으면 접근 가능한 id만 조회한다', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const { service: query } = service({
      prisma: {
        department: { findMany, findFirst: jest.fn() },
        departmentMember: {
          findMany: jest.fn().mockResolvedValue([{ department_id: 9n }]),
          findFirst: jest.fn(),
        },
        userPermissionGrant: {
          findMany: jest.fn().mockResolvedValue([{ scope_id: 8n }]),
        },
      },
      grants: {
        hasOrganizationCreationGrant: jest.fn().mockResolvedValue(false),
      },
    });
    await query.listDepartments({ actorUserId: 1n });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: { in: expect.arrayContaining([8n, 9n]) } }),
      }),
    );
  });

  it('상세는 권한·구성원 없으면 403이다', async () => {
    const { service: query } = service({
      prisma: {
        department: {
          findMany: jest.fn(),
          findFirst: jest.fn().mockResolvedValue({
            id: 5n,
            team_id: 1n,
            name: '부서',
            category: DepartmentCategory.AGENCY,
            description: null,
            contact: null,
            sort_order: 0,
          }),
        },
        departmentMember: {
          findMany: jest.fn(),
          findFirst: jest.fn().mockResolvedValue(null),
        },
      },
      grants: {
        hasOrganizationManagementGrant: jest.fn().mockResolvedValue(false),
      },
    });
    await expect(query.getDepartment(1n, 5n)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('없는 부서는 404이다', async () => {
    const { service: query } = service();
    await expect(query.getDepartment(1n, 5n)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('기타 조직 목록은 id desc 커서다', async () => {
    const { service: query } = service({
      prisma: {
        other: {
          findMany: jest.fn().mockResolvedValue([
            { id: 4n, team_id: 40n, name: 'A', description: null },
            { id: 3n, team_id: 39n, name: 'B', description: null },
          ]),
          findFirst: jest.fn(),
        },
      },
    });
    const page = await query.listOthers({ actorUserId: 1n, limit: 1 });
    expect(page.page_info.next_cursor).toBe(encodeCursor(['4']));
  });

  it('기타 조직 관리 권한 판정에 OTHER scope를 쓴다', async () => {
    const hasOrganizationManagementGrant = jest.fn().mockResolvedValue(true);
    const { service: query } = service({
      prisma: {
        other: {
          findMany: jest.fn(),
          findFirst: jest.fn().mockResolvedValue({
            id: 7n,
            team_id: 70n,
            name: '기타',
            description: null,
          }),
        },
      },
      grants: { hasOrganizationManagementGrant },
    });
    await query.getOther(1n, 7n);
    expect(hasOrganizationManagementGrant).toHaveBeenCalledWith(
      1n,
      PermissionScopeType.OTHER,
      7n,
    );
  });
});
