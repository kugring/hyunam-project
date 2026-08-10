import { Role } from '@prisma/client';

/** JWT에 담기는 인증 방식 — 가드가 엔드포인트 허용 범위를 검사(AuthMethodGuard). */
export type AuthMethod = 'pin' | 'password' | 'oauth' | 'guest';

/** JWT payload */
export interface JwtPayload {
  sub: string; // user id
  role: Role;
  am: AuthMethod; // auth method
}

/** req.user에 실리는 인증 주체 */
export interface AuthUser {
  id: string;
  role: Role;
  am: AuthMethod;
  is_media_staff: boolean;
  is_clergy: boolean;
  is_guest: boolean;
  is_group_account: boolean;
}
