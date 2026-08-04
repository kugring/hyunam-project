import { z } from 'zod';

/**
 * 환경변수 스키마 — 부팅 시 1회 검증. 누락·형식 오류면 즉시 실패시켜
 * "설정이 틀렸는데 런타임에 뒤늦게 터지는" 상황을 방지한다.
 */
const numeric = (def: number) =>
  z.coerce.number().int().default(def);

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: numeric(4000),
  TZ: z.string().default('Asia/Seoul'),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL 필요'),
  REDIS_URL: z.string().default('redis://localhost:6379'),

  JWT_SECRET: z.string().min(1, 'JWT_SECRET 필요'),
  JWT_EXPIRES_IN: z.string().default('10y'),
  JWT_PIN_EXPIRES_IN: z.string().default('10y'),
  // PIN 조회용 HMAC 키 — JWT_SECRET과 분리(JWT 로테이션이 PIN 로그인을 깨지 않게)
  PIN_LOOKUP_SECRET: z.string().min(1, 'PIN_LOOKUP_SECRET 필요'),

  FILE_UPLOAD_DIR: z.string().default('./uploads'),
  FILE_PUBLIC_BASE_URL: z.string().default('http://localhost:4000/api/files'),
  FILE_MAX_SIZE_MB: numeric(20),

  FRONTEND_URL: z.string().default('https://hyunam.cloud'),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),

  KIOSK_IDLE_MS: numeric(60000),
  CASH_ORDER_TIMEOUT_MS: numeric(300000),
  POINT_CHARGE_TIMEOUT_MS: numeric(60000),
  POINT_CHARGE_MIN: numeric(1000),
  POINT_CHARGE_MAX: numeric(1000000),
  POINT_CHARGE_UNIT: numeric(100),
  AUTH_MAX_ATTEMPTS: numeric(5),
  AUTH_LOCK_MS: numeric(60000),
  CART_ITEM_MAX: numeric(10),
  CART_ITEMS_MAX: numeric(20),

  KAKAO_CLIENT_ID: z.string().optional().default(''),
  KAKAO_CLIENT_SECRET: z.string().optional().default(''),
  KAKAO_CALLBACK_URL: z.string().optional().default(''),
  NAVER_CLIENT_ID: z.string().optional().default(''),
  NAVER_CLIENT_SECRET: z.string().optional().default(''),
  NAVER_CALLBACK_URL: z.string().optional().default(''),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
  GOOGLE_CALLBACK_URL: z.string().optional().default(''),

  GOOGLE_APPLICATION_CREDENTIALS: z.string().optional().default(''),
  TTS_VOICE_NAME: z.string().default('ko-KR-Neural2-A'),
  TTS_LANG: z.string().default('ko-KR'),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`환경변수 검증 실패:\n${issues}`);
  }
  return parsed.data;
}
