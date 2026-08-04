import { SetMetadata } from '@nestjs/common';
import { Role } from '@prisma/client';

export const ROLES_KEY = 'roles';
/** 엔드포인트 허용 role 지정: @Roles(Role.CAFE_KEEPER) */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
