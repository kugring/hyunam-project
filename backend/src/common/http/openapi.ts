import type { INestApplication } from '@nestjs/common';
import {
  ApiProperty,
  DocumentBuilder,
  SwaggerModule,
  type ApiPropertyOptions,
  type OpenAPIObject,
} from '@nestjs/swagger';

export const OPENAPI_TITLE = '현암교회 통합 온라인 서비스 API';
export const OPENAPI_VERSION = '1.0.0';
export const OPENAPI_UI_PATH = 'api/docs';
export const OPENAPI_SERVER_URL = '/api';
export const ACCESS_TOKEN_SECURITY_SCHEME = 'access-token';

/** 기술스펙 §2. 음수가 허용되는 회계 표시값만 부호를 받는다. */
export const ID_SCHEMA_PATTERN = '^[0-9]+$';
export const SIGNED_AMOUNT_SCHEMA_PATTERN = '^-?[0-9]+$';

/**
 * 전역 prefix는 `servers` 한 곳에만 적는다.
 * `verify:guards`도 데코레이터 경로를 prefix 없이 대조하므로 두 검증이 같은 좌표계를 쓴다.
 */
export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle(OPENAPI_TITLE)
    .setDescription(
      '제이라움 카페 키오스크와 교회 포털을 하나의 백엔드에서 제공한다. ' +
        'BIGINT 식별자와 금액은 10진 문자열이다.',
    )
    .setVersion(OPENAPI_VERSION)
    .addServer(OPENAPI_SERVER_URL)
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      ACCESS_TOKEN_SECURITY_SCHEME,
    )
    .build();

  return SwaggerModule.createDocument(app, config, { ignoreGlobalPrefix: true });
}

/** 라우트·DTO 전체 목록은 공격자에게 지도다. production에는 붙이지 않는다. */
export function configureOpenApi(app: INestApplication, nodeEnv: string): void {
  if (nodeEnv === 'production') return;
  SwaggerModule.setup(OPENAPI_UI_PATH, app, buildOpenApiDocument(app));
}

/**
 * `type`·`pattern`을 spread 뒤에 둬서 호출자가 덮어쓸 수 없게 한다.
 * 설명·예시·nullable은 자유롭게 얹는다. 검사로 막는 대신 구조로 막는다.
 */
function bigIntPropertyOptions(
  pattern: string,
  example: string,
  options: ApiPropertyOptions,
): ApiPropertyOptions {
  return { example, ...options, type: String, pattern };
}

/**
 * `@ApiProperty({ type: Number })`로 BIGINT를 선언하는 것이 P4에서 가장 나오기 쉬운 실수다.
 * 옵션 계산을 순수 함수로 빼서 swagger 리플렉션 없이 검사한다.
 */
export function idPropertyOptions(options: ApiPropertyOptions = {}): ApiPropertyOptions {
  return bigIntPropertyOptions(ID_SCHEMA_PATTERN, '41', options);
}

export function amountPropertyOptions(options: ApiPropertyOptions = {}): ApiPropertyOptions {
  return bigIntPropertyOptions(ID_SCHEMA_PATTERN, '3500', options);
}

export function signedAmountPropertyOptions(options: ApiPropertyOptions = {}): ApiPropertyOptions {
  return bigIntPropertyOptions(SIGNED_AMOUNT_SCHEMA_PATTERN, '-3500', options);
}

export const ApiIdProperty = (options: ApiPropertyOptions = {}): PropertyDecorator =>
  ApiProperty(idPropertyOptions(options));

export const ApiAmountProperty = (options: ApiPropertyOptions = {}): PropertyDecorator =>
  ApiProperty(amountPropertyOptions(options));

export const ApiSignedAmountProperty = (options: ApiPropertyOptions = {}): PropertyDecorator =>
  ApiProperty(signedAmountPropertyOptions(options));
