import {
  DEFAULT_TTS_PROVIDER,
  TTS_CALL_LANG,
  buildTtsCallPayload,
  buildTtsCallText,
  normalizeCallName,
  parseTtsCallSettings,
  resolveTtsProvider,
  type TtsCallSettings,
} from './tts-call-policy';
import { TtsCallConfigurationError, TtsCallInputError } from './tts-call.errors';

const ENABLED_SETTINGS: TtsCallSettings = { enabled: true, voice: null, rate: 1 };

describe('resolveTtsProvider', () => {
  it('TTS_PROVIDER가 없거나 비면 browser-event를 사용한다', () => {
    expect(resolveTtsProvider(undefined)).toBe(DEFAULT_TTS_PROVIDER);
    expect(resolveTtsProvider(null)).toBe(DEFAULT_TTS_PROVIDER);
    expect(resolveTtsProvider('   ')).toBe(DEFAULT_TTS_PROVIDER);
  });

  it('지원 adapter는 그대로 사용한다', () => {
    expect(resolveTtsProvider(' browser-event ')).toBe(DEFAULT_TTS_PROVIDER);
  });

  it('adapter가 없는 provider는 fail-closed한다', () => {
    expect(() => resolveTtsProvider('google-cloud')).toThrow(TtsCallConfigurationError);
  });
});

describe('parseTtsCallSettings', () => {
  it('설정 행이 없으면 발화하지 않는 fallback을 쓴다', () => {
    expect(parseTtsCallSettings([])).toEqual({ enabled: false, voice: null, rate: 1 });
  });

  it('유효한 행을 그대로 반영하고 voice를 trim한다', () => {
    const settings = parseTtsCallSettings([
      { key: 'tts_enabled', value: true },
      { key: 'tts_voice', value: '  Google 한국의  ' },
      { key: 'tts_rate', value: 1.25 },
    ]);
    expect(settings).toEqual({ enabled: true, voice: 'Google 한국의', rate: 1.25 });
  });

  it('허용 키가 아닌 행은 무시한다', () => {
    expect(parseTtsCallSettings([{ key: 'pin_kiosk_max_attempts', value: 20 }])).toEqual({
      enabled: false,
      voice: null,
      rate: 1,
    });
  });

  it('tts_enabled가 boolean이 아니면 fail-closed한다', () => {
    expect(() => parseTtsCallSettings([{ key: 'tts_enabled', value: 'true' }])).toThrow(
      TtsCallConfigurationError,
    );
    expect(() => parseTtsCallSettings([{ key: 'tts_enabled', value: 1 }])).toThrow(
      TtsCallConfigurationError,
    );
  });

  it('tts_voice가 문자열이 아니거나 길이를 벗어나면 fail-closed한다', () => {
    expect(() => parseTtsCallSettings([{ key: 'tts_voice', value: 7 }])).toThrow(
      TtsCallConfigurationError,
    );
    expect(() => parseTtsCallSettings([{ key: 'tts_voice', value: '   ' }])).toThrow(
      TtsCallConfigurationError,
    );
    expect(() => parseTtsCallSettings([{ key: 'tts_voice', value: 'a'.repeat(81) }])).toThrow(
      TtsCallConfigurationError,
    );
  });

  it('tts_voice 80자 경계는 허용한다', () => {
    expect(parseTtsCallSettings([{ key: 'tts_voice', value: 'a'.repeat(80) }]).voice).toHaveLength(
      80,
    );
  });

  it('tts_rate가 수가 아니거나 0.5~2.0을 벗어나면 fail-closed한다', () => {
    expect(() => parseTtsCallSettings([{ key: 'tts_rate', value: '1.0' }])).toThrow(
      TtsCallConfigurationError,
    );
    expect(() => parseTtsCallSettings([{ key: 'tts_rate', value: Number.NaN }])).toThrow(
      TtsCallConfigurationError,
    );
    expect(() => parseTtsCallSettings([{ key: 'tts_rate', value: 0.49 }])).toThrow(
      TtsCallConfigurationError,
    );
    expect(() => parseTtsCallSettings([{ key: 'tts_rate', value: 2.01 }])).toThrow(
      TtsCallConfigurationError,
    );
  });

  it('tts_rate 경계값은 허용한다', () => {
    expect(parseTtsCallSettings([{ key: 'tts_rate', value: 0.5 }]).rate).toBe(0.5);
    expect(parseTtsCallSettings([{ key: 'tts_rate', value: 2 }]).rate).toBe(2);
  });
});

describe('normalizeCallName', () => {
  it('C0·DEL·C1 제어문자를 공백으로 바꾸고 연속 공백을 접는다', () => {
    const raw = `김${String.fromCharCode(0x00)}철${String.fromCharCode(0x07)}수`;
    expect(normalizeCallName(raw)).toBe('김 철 수');
    expect(normalizeCallName(`민${String.fromCharCode(0x7f)}${String.fromCharCode(0x9f)}수`)).toBe(
      '민 수',
    );
  });

  it('줄바꿈과 탭도 단어 경계를 유지한 공백으로 접는다', () => {
    expect(normalizeCallName('김\n\t 영희  \r\n')).toBe('김 영희');
  });

  it('제어문자와 공백만 남으면 거절한다', () => {
    expect(() => normalizeCallName('   ')).toThrow(TtsCallInputError);
    expect(() => normalizeCallName(String.fromCharCode(0x00, 0x1f))).toThrow(TtsCallInputError);
  });

  it('100자 경계는 허용하고 초과는 거절한다', () => {
    expect(normalizeCallName('가'.repeat(100))).toHaveLength(100);
    expect(() => normalizeCallName('가'.repeat(101))).toThrow(TtsCallInputError);
  });

  it('길이는 UTF-16이 아니라 코드 포인트로 센다', () => {
    // 서로게이트 쌍 100개는 UTF-16 길이 200이지만 MySQL utf8mb4 기준 100자다.
    expect(normalizeCallName('𝟙'.repeat(100))).toHaveLength(200);
    expect(() => normalizeCallName('𝟙'.repeat(101))).toThrow(TtsCallInputError);
  });
});

describe('buildTtsCallText', () => {
  it('발화 문장을 고정 형식으로 만든다', () => {
    expect(buildTtsCallText('김철수')).toBe('김철수님, 주문하신 음료가 준비되었습니다.');
  });
});

describe('buildTtsCallPayload', () => {
  it('schemaVersion 1과 10진 문자열 orderId를 담고 BIGINT를 노출하지 않는다', () => {
    const payload = buildTtsCallPayload({
      provider: DEFAULT_TTS_PROVIDER,
      orderId: 9_007_199_254_740_993n,
      callName: '김철수',
      settings: ENABLED_SETTINGS,
    });

    expect(payload).toEqual({
      schemaVersion: 1,
      provider: DEFAULT_TTS_PROVIDER,
      orderId: '9007199254740993',
      text: '김철수님, 주문하신 음료가 준비되었습니다.',
      lang: TTS_CALL_LANG,
      voice: null,
      rate: 1,
    });
    expect(typeof payload.orderId).toBe('string');
    expect(JSON.stringify(payload)).toContain('"orderId":"9007199254740993"');
  });

  it('설정한 voice와 rate를 그대로 싣는다', () => {
    const payload = buildTtsCallPayload({
      provider: DEFAULT_TTS_PROVIDER,
      orderId: 12n,
      callName: '  이 영희 ',
      settings: { enabled: true, voice: 'Google 한국의', rate: 1.5 },
    });

    expect(payload.voice).toBe('Google 한국의');
    expect(payload.rate).toBe(1.5);
    expect(payload.text).toBe('이 영희님, 주문하신 음료가 준비되었습니다.');
  });

  it('호출명이 유효하지 않으면 payload를 만들지 않는다', () => {
    expect(() =>
      buildTtsCallPayload({
        provider: DEFAULT_TTS_PROVIDER,
        orderId: 12n,
        callName: '   ',
        settings: ENABLED_SETTINGS,
      }),
    ).toThrow(TtsCallInputError);
  });
});
