import { z } from 'zod';

export const JWT_TOKEN_TYPES = ['access', 'refresh'] as const;

export type JwtTokenType = (typeof JWT_TOKEN_TYPES)[number];

const decimalId = z.string().regex(/^[1-9]\d*$/);

const jwtClaimsSchema = z.object({
  sub: decimalId,
  sid: decimalId,
  typ: z.enum(JWT_TOKEN_TYPES),
  jti: z.string().uuid(),
});

export type JwtClaims = z.infer<typeof jwtClaimsSchema>;

export interface JwtTokenSubject {
  userId: bigint;
  sessionId: bigint;
}

export interface JwtTokenPair {
  accessToken: string;
  refreshToken: string;
  refreshTokenHash: string;
  accessExpiresAt: Date;
  refreshExpiresAt: Date;
}

export function parseJwtClaims(value: unknown, expectedType: JwtTokenType): JwtClaims {
  const claims = jwtClaimsSchema.parse(value);

  if (claims.typ !== expectedType) {
    throw new Error(`예상 토큰 유형은 ${expectedType}입니다.`);
  }

  return claims;
}
