import { SetMetadata } from '@nestjs/common';

import {
  type OrganizationScopeType,
  type PermissionCode,
  type ScopedPermissionType,
} from './permission.types';

export const PERMISSION_REQUIREMENT_METADATA = 'hyunam:permission-requirement';
export const ORGANIZATION_REQUIREMENT_METADATA = 'hyunam:organization-requirement';

export type PermissionRequirement =
  | { kind: 'GLOBAL'; permissionCode: PermissionCode }
  | {
      kind: 'ROUTE_SCOPE';
      permissionCode: PermissionCode;
      scopeType: ScopedPermissionType;
      routeParam: string;
    };

export type OrganizationRequirement =
  | { kind: 'CREATE' }
  | { kind: 'MANAGE'; scopeType: OrganizationScopeType; routeParam: string };

export const RequireGlobalPermission = (permissionCode: PermissionCode) =>
  SetMetadata(PERMISSION_REQUIREMENT_METADATA, {
    kind: 'GLOBAL',
    permissionCode,
  } satisfies PermissionRequirement);

export const RequireScopedPermission = (
  permissionCode: PermissionCode,
  scopeType: ScopedPermissionType,
  routeParam: string,
) =>
  SetMetadata(PERMISSION_REQUIREMENT_METADATA, {
    kind: 'ROUTE_SCOPE',
    permissionCode,
    scopeType,
    routeParam,
  } satisfies PermissionRequirement);

export const RequireOrganizationCreation = () =>
  SetMetadata(ORGANIZATION_REQUIREMENT_METADATA, {
    kind: 'CREATE',
  } satisfies OrganizationRequirement);

export const RequireOrganizationManagement = (
  scopeType: OrganizationScopeType,
  routeParam: string,
) =>
  SetMetadata(ORGANIZATION_REQUIREMENT_METADATA, {
    kind: 'MANAGE',
    scopeType,
    routeParam,
  } satisfies OrganizationRequirement);
