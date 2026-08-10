import { TtsCallConfigurationError, TtsCallInputError } from './tts-call.errors';

export const TTS_CALL_PAYLOAD_SCHEMA_VERSION = 1 as const;

// 발화 문장이 한국어로 고정이므로 lang은 운영 설정이 아니라 도메인 상수다.
export const TTS_CALL_LANG = 'ko-KR';

export const DEFAULT_TTS_PROVIDER = 'browser-event';

const SUPPORTED_TTS_PROVIDERS: readonly string[] = [DEFAULT_TTS_PROVIDER];

export const TTS_SETTING_KEYS = ['tts_enabled', 'tts_voice', 'tts_rate'] as const;

export type TtsSettingKey = (typeof TTS_SETTING_KEYS)[number];

const MIN_TTS_RATE = 0.5;
const MAX_TTS_RATE = 2;
const MAX_TTS_VOICE_LENGTH = 80;
const MAX_CALL_NAME_LENGTH = 100;

const C0_CONTROL_END = 0x1f;
const DEL_CONTROL = 0x7f;
const C1_CONTROL_END = 0x9f;

const WHITESPACE_RUN = /\s+/gu;

export interface TtsCallSettings {
  enabled: boolean;
  voice: string | null;
  rate: number;
}

// 설정 행이 없을 때만 쓰는 코드 fallback이다. CafeSetting 기본값·seed는 provider 선정까지 보류한다.
const TTS_SETTING_FALLBACK: TtsCallSettings = {
  enabled: false,
  voice: null,
  rate: 1,
};

export interface TtsSettingRow {
  key: string;
  value: unknown;
}

export interface TtsCallPayload {
  schemaVersion: typeof TTS_CALL_PAYLOAD_SCHEMA_VERSION;
  provider: string;
  orderId: string;
  text: string;
  lang: string;
  voice: string | null;
  rate: number;
}

export interface BuildTtsCallPayloadInput {
  provider: string;
  orderId: bigint;
  callName: string;
  settings: TtsCallSettings;
}

export function resolveTtsProvider(raw: string | null | undefined): string {
  const normalized = (raw ?? '').trim();
  if (normalized.length === 0) return DEFAULT_TTS_PROVIDER;
  if (!SUPPORTED_TTS_PROVIDERS.includes(normalized)) {
    throw new TtsCallConfigurationError(
      `TTS_PROVIDER ${normalized}는 지원하지 않는 adapter입니다.`,
    );
  }
  return normalized;
}

export function parseTtsCallSettings(rows: readonly TtsSettingRow[]): TtsCallSettings {
  const settings: TtsCallSettings = { ...TTS_SETTING_FALLBACK };
  for (const row of rows) {
    switch (row.key) {
      case 'tts_enabled':
        settings.enabled = parseEnabled(row.value);
        break;
      case 'tts_voice':
        settings.voice = parseVoice(row.value);
        break;
      case 'tts_rate':
        settings.rate = parseRate(row.value);
        break;
      default:
        break;
    }
  }
  return settings;
}

export function normalizeCallName(raw: string): string {
  const normalized = stripControlCharacters(raw).replace(WHITESPACE_RUN, ' ').trim();
  if (normalized.length === 0) {
    throw new TtsCallInputError('호출명이 비어 있습니다.');
  }
  return enforceCallNameLength(normalized);
}

export function buildTtsCallText(callName: string): string {
  return `${callName}님, 주문하신 음료가 준비되었습니다.`;
}

export function buildTtsCallPayload(input: BuildTtsCallPayloadInput): TtsCallPayload {
  const callName = normalizeCallName(input.callName);
  return {
    schemaVersion: TTS_CALL_PAYLOAD_SCHEMA_VERSION,
    provider: input.provider,
    orderId: input.orderId.toString(),
    text: buildTtsCallText(callName),
    lang: TTS_CALL_LANG,
    voice: input.settings.voice,
    rate: input.settings.rate,
  };
}

// C0 제어문자, DEL, C1 제어문자를 공백으로 바꿔 단어 경계를 유지한다.
// 정규식 리터럴에 제어문자를 직접 넣으면 소스가 오염되므로 코드 포인트로 판정한다.
function stripControlCharacters(raw: string): string {
  return Array.from(raw, (character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    const isControl =
      codePoint <= C0_CONTROL_END || (codePoint >= DEL_CONTROL && codePoint <= C1_CONTROL_END);
    return isControl ? ' ' : character;
  }).join('');
}

/**
 * 정규화된 호출명이 100자를 넘을 때의 처리다.
 *
 * CASH 주문의 call_name은 VARCHAR(100)이라 초과할 수 없지만, POINT 주문은
 * CafeAccount.display_name VARCHAR(150)에서 오므로 초과가 가능하다.
 *
 * 현재는 fail-closed로 거절한다. 조용히 잘라서 엉뚱한 이름을 부르는 것보다
 * 카페지기가 display_name을 고치도록 드러내는 편이 낫다고 판단했다.
 */
function enforceCallNameLength(normalized: string): string {
  // MySQL utf8mb4 VARCHAR는 코드 포인트를 세므로 UTF-16 길이가 아니라 코드 포인트로 센다.
  const codePoints = Array.from(normalized);
  if (codePoints.length > MAX_CALL_NAME_LENGTH) {
    throw new TtsCallInputError(`호출명은 ${MAX_CALL_NAME_LENGTH}자 이하여야 합니다.`);
  }
  return normalized;
}

function parseEnabled(value: unknown): boolean {
  if (typeof value !== 'boolean') {
    throw new TtsCallConfigurationError('CafeSetting tts_enabled는 boolean이어야 합니다.');
  }
  return value;
}

function parseVoice(value: unknown): string {
  if (typeof value !== 'string') {
    throw new TtsCallConfigurationError('CafeSetting tts_voice는 문자열이어야 합니다.');
  }
  const normalized = value.trim();
  if (normalized.length === 0 || Array.from(normalized).length > MAX_TTS_VOICE_LENGTH) {
    throw new TtsCallConfigurationError(
      `CafeSetting tts_voice는 1~${MAX_TTS_VOICE_LENGTH}자여야 합니다.`,
    );
  }
  return normalized;
}

function parseRate(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TtsCallConfigurationError('CafeSetting tts_rate는 유한한 수여야 합니다.');
  }
  if (value < MIN_TTS_RATE || value > MAX_TTS_RATE) {
    throw new TtsCallConfigurationError(
      `CafeSetting tts_rate는 ${MIN_TTS_RATE}~${MAX_TTS_RATE} 범위여야 합니다.`,
    );
  }
  return value;
}
