import { PermissionScopeType } from '@prisma/client';

export const PERMISSION_CODES = [
  'MEDIA_VIEW',
  'MEDIA_UPLOAD',
  'MEDIA_EDIT_OWN',
  'MEDIA_EDIT_ANY',
  'MEDIA_PUBLISH',
  'MEDIA_ARCHIVE',
  'MEDIA_PERMISSION_GRANT',
  'ORG_MANAGE',
  'LEDGER_ADJUST',
] as const;

export type PermissionCode = (typeof PERMISSION_CODES)[number];

export const ORGANIZATION_SCOPE_TYPES = [
  PermissionScopeType.PRAISE,
  PermissionScopeType.CHOIR,
  PermissionScopeType.DEPARTMENT,
  PermissionScopeType.OTHER,
] as const;

export type OrganizationScopeType = (typeof ORGANIZATION_SCOPE_TYPES)[number];
export type ScopedPermissionType = Exclude<PermissionScopeType, 'GLOBAL'>;

export interface GlobalPermissionScope {
  type: typeof PermissionScopeType.GLOBAL;
  id: null;
}

export interface ScopedPermissionScope {
  type: ScopedPermissionType;
  id: bigint;
}

export type PermissionScope = GlobalPermissionScope | ScopedPermissionScope;

export function globalPermissionScope(): GlobalPermissionScope {
  return { type: PermissionScopeType.GLOBAL, id: null };
}

export function scopedPermissionScope(
  type: ScopedPermissionType,
  id: bigint,
): ScopedPermissionScope {
  if (id <= 0n) {
    throw new Error('permission scope ID는 양수여야 합니다.');
  }

  return { type, id };
}
