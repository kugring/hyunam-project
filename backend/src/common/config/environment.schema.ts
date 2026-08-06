import { z } from 'zod';

const emptyToUndefined = (value: unknown): unknown => (value === '' ? undefined : value);

const optionalText = z.preprocess(emptyToUndefined, z.string().trim().min(1).optional());

const optionalUrl = z.preprocess(emptyToUndefined, z.string().url().optional());

const optionalSecret = z.preprocess(emptyToUndefined, z.string().min(32).optional());

const mysqlUrl = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .url()
    .refine((value) => new URL(value).protocol === 'mysql:', {
      message: 'DATABASE_URL은 mysql: protocol이어야 합니다.',
    })
    .optional(),
);

const redisUrl = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .url()
    .refine((value) => ['redis:', 'rediss:'].includes(new URL(value).protocol), {
      message: 'REDIS_URL은 redis: 또는 rediss: protocol이어야 합니다.',
    })
    .optional(),
);

const duration = z.string().regex(/^\d+(ms|s|m|h|d)$/, 'TTL은 15m, 30d 같은 형식이어야 합니다.');

const REQUIRED_OUTSIDE_TEST = [
  'DATABASE_URL',
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'OAUTH_KAKAO_CLIENT_ID',
  'OAUTH_KAKAO_CLIENT_SECRET',
  'OAUTH_KAKAO_REDIRECT_URI',
  'OAUTH_NAVER_CLIENT_ID',
  'OAUTH_NAVER_CLIENT_SECRET',
  'OAUTH_NAVER_REDIRECT_URI',
  'OAUTH_GOOGLE_CLIENT_ID',
  'OAUTH_GOOGLE_CLIENT_SECRET',
  'OAUTH_GOOGLE_REDIRECT_URI',
  'PIN_LOOKUP_SECRET',
  'FILE_STORAGE_LOCAL_ROOT',
] as const;

export const environmentSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(65_535).default(4000)),
    DATABASE_URL: mysqlUrl,
    APP_TIMEZONE: z.literal('Asia/Seoul').default('Asia/Seoul'),
    CORS_ORIGINS: z.string().min(1).default('http://localhost:5173'),

    JWT_ACCESS_SECRET: optionalSecret,
    JWT_ACCESS_TTL: duration.default('15m'),
    JWT_REFRESH_SECRET: optionalSecret,
    JWT_REFRESH_TTL: duration.default('30d'),

    OAUTH_KAKAO_CLIENT_ID: optionalText,
    OAUTH_KAKAO_CLIENT_SECRET: optionalSecret,
    OAUTH_KAKAO_REDIRECT_URI: optionalUrl,
    OAUTH_NAVER_CLIENT_ID: optionalText,
    OAUTH_NAVER_CLIENT_SECRET: optionalSecret,
    OAUTH_NAVER_REDIRECT_URI: optionalUrl,
    OAUTH_GOOGLE_CLIENT_ID: optionalText,
    OAUTH_GOOGLE_CLIENT_SECRET: optionalSecret,
    OAUTH_GOOGLE_REDIRECT_URI: optionalUrl,
    /** 있으면 OAuth callback이 토큰을 query로 실어 302한다. 없으면 JSON 토큰 응답. */
    OAUTH_SUCCESS_REDIRECT: optionalUrl,

    PIN_LOOKUP_SECRET: optionalSecret,

    FILE_STORAGE_DRIVER: z.literal('local').default('local'),
    FILE_STORAGE_LOCAL_ROOT: optionalText,
    FILE_MAX_BYTES: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number()
        .int()
        .positive()
        .default(20 * 1024 * 1024),
    ),
    FILE_ALLOWED_MIME_TYPES: z
      .string()
      .min(1)
      .default('image/jpeg,image/png,image/webp,application/pdf,audio/mpeg,audio/wav'),

    TTS_PROVIDER: optionalText,
    TTS_API_KEY: optionalSecret,
    SOCKET_CORS_ORIGIN: optionalUrl,
    REDIS_URL: redisUrl,
    OUTBOX_POLL_INTERVAL_MS: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(100).max(60_000).default(1_000),
    ),
    OUTBOX_MAX_RETRIES: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).max(100).default(10),
    ),
  })
  .superRefine((environment, context) => {
    if (environment.NODE_ENV === 'test') return;

    for (const key of REQUIRED_OUTSIDE_TEST) {
      if (environment[key] === undefined) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key],
          message: `${key}는 test 이외 환경에서 필수입니다.`,
        });
      }
    }
  });

export type AppEnvironment = z.infer<typeof environmentSchema>;

export function validateEnvironment(environment: Record<string, unknown>): AppEnvironment {
  return environmentSchema.parse(environment);
}
