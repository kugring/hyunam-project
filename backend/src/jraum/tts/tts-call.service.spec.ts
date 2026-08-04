import type { ConfigService } from '@nestjs/config';
import { CafeOrderStatus, PaymentMethod } from '@prisma/client';

import type { AppEnvironment } from '@/common/config';
import type { PrismaService } from '@/common/database';

import { DEFAULT_TTS_PROVIDER, TTS_CALL_LANG } from './tts-call-policy';
import {
  TtsCallConfigurationError,
  TtsCallInputError,
  TtsCallNotCallableError,
  TtsCallUnavailableError,
} from './tts-call.errors';
import { TtsCallService } from './tts-call.service';

const ENABLED_ROWS = [{ key: 'tts_enabled', value: true }];

function cashOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: 41n,
    status: CafeOrderStatus.COMPLETED,
    payment_method: PaymentMethod.CASH,
    call_name: '김철수',
    cafeAccount: null,
    ...overrides,
  };
}

function pointOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: 42n,
    status: CafeOrderStatus.COMPLETED,
    payment_method: PaymentMethod.POINT,
    call_name: null,
    cafeAccount: { display_name: '이영희', deleted_at: null },
    ...overrides,
  };
}

function prismaHarness(settingRows: unknown[] = ENABLED_ROWS, order: unknown = cashOrder()) {
  return {
    cafeSetting: { findMany: jest.fn().mockResolvedValue(settingRows) },
    cafeOrder: { findFirst: jest.fn().mockResolvedValue(order) },
  };
}

function configHarness(provider?: string): ConfigService<AppEnvironment, true> {
  return { get: jest.fn().mockReturnValue(provider) } as unknown as ConfigService<
    AppEnvironment,
    true
  >;
}

function service(harness: object, provider?: string): TtsCallService {
  return new TtsCallService(harness as unknown as PrismaService, configHarness(provider));
}

describe('TtsCallService', () => {
  it('설정 행이 없으면 발화하지 않고 주문을 조회하지 않는다', async () => {
    const harness = prismaHarness([]);

    await expect(service(harness).resolveCall(41n)).resolves.toEqual({
      enabled: false,
      reason: 'DISABLED',
    });
    expect(harness.cafeOrder.findFirst).not.toHaveBeenCalled();
  });

  it('tts_enabled가 false면 발화하지 않는다', async () => {
    const harness = prismaHarness([{ key: 'tts_enabled', value: false }]);

    await expect(service(harness).resolveCall(41n)).resolves.toEqual({
      enabled: false,
      reason: 'DISABLED',
    });
  });

  it('활성 CafeSetting만 조회한다', async () => {
    const harness = prismaHarness([]);
    await service(harness).resolveCall(41n);

    expect(harness.cafeSetting.findMany).toHaveBeenCalledWith({
      where: { key: { in: ['tts_enabled', 'tts_voice', 'tts_rate'] }, deleted_at: null },
      select: { key: true, value: true },
    });
  });

  it('CASH 완료 주문은 call_name으로 호출 payload를 만든다', async () => {
    const harness = prismaHarness(ENABLED_ROWS, cashOrder());

    await expect(service(harness).resolveCall(41n)).resolves.toEqual({
      enabled: true,
      payload: {
        schemaVersion: 1,
        provider: DEFAULT_TTS_PROVIDER,
        orderId: '41',
        text: '김철수님, 주문하신 음료가 준비되었습니다.',
        lang: TTS_CALL_LANG,
        voice: null,
        rate: 1,
      },
    });
    expect(harness.cafeOrder.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 41n, deleted_at: null } }),
    );
  });

  it('POINT 완료 주문은 활성 CafeAccount display_name으로 호출한다', async () => {
    const harness = prismaHarness(ENABLED_ROWS, pointOrder());
    const result = await service(harness).resolveCall(42n);

    expect(result).toEqual({
      enabled: true,
      payload: expect.objectContaining({
        orderId: '42',
        text: '이영희님, 주문하신 음료가 준비되었습니다.',
      }),
    });
  });

  it('설정한 voice와 rate를 payload에 싣는다', async () => {
    const harness = prismaHarness(
      [
        { key: 'tts_enabled', value: true },
        { key: 'tts_voice', value: 'Google 한국의' },
        { key: 'tts_rate', value: 1.25 },
      ],
      cashOrder(),
    );
    const result = await service(harness).resolveCall(41n);

    expect(result).toEqual({
      enabled: true,
      payload: expect.objectContaining({ voice: 'Google 한국의', rate: 1.25 }),
    });
  });

  it('호출명의 제어문자를 정규화해 발화 문장을 만든다', async () => {
    const harness = prismaHarness(
      ENABLED_ROWS,
      cashOrder({ call_name: `김${String.fromCharCode(0x00)}  철수 ` }),
    );
    const result = await service(harness).resolveCall(41n);

    expect(result).toEqual({
      enabled: true,
      payload: expect.objectContaining({ text: '김 철수님, 주문하신 음료가 준비되었습니다.' }),
    });
  });

  it.each([CafeOrderStatus.WAITING, CafeOrderStatus.CANCELLED, CafeOrderStatus.REFUNDED])(
    '%s 주문은 호출하지 않는다',
    async (status) => {
      const harness = prismaHarness(ENABLED_ROWS, cashOrder({ status }));

      await expect(service(harness).resolveCall(41n)).rejects.toThrow(TtsCallNotCallableError);
    },
  );

  it('활성 주문이 없으면 호출하지 않는다', async () => {
    const harness = prismaHarness(ENABLED_ROWS, null);

    await expect(service(harness).resolveCall(41n)).rejects.toThrow(TtsCallNotCallableError);
  });

  it('POINT 주문의 CafeAccount가 삭제됐으면 호출하지 않는다', async () => {
    const harness = prismaHarness(
      ENABLED_ROWS,
      pointOrder({ cafeAccount: { display_name: '이영희', deleted_at: new Date() } }),
    );

    await expect(service(harness).resolveCall(42n)).rejects.toThrow(TtsCallNotCallableError);
  });

  it('CASH 주문에 호출명이 없으면 데이터 무결성 오류로 처리한다', async () => {
    const harness = prismaHarness(ENABLED_ROWS, cashOrder({ call_name: null }));

    await expect(service(harness).resolveCall(41n)).rejects.toThrow(TtsCallUnavailableError);
  });

  it('잘못된 CafeSetting은 fail-closed한다', async () => {
    const harness = prismaHarness([
      { key: 'tts_enabled', value: true },
      { key: 'tts_rate', value: 3 },
    ]);

    await expect(service(harness).resolveCall(41n)).rejects.toThrow(TtsCallConfigurationError);
  });

  it('adapter가 없는 TTS_PROVIDER는 fail-closed한다', async () => {
    const harness = prismaHarness(ENABLED_ROWS, cashOrder());

    await expect(service(harness, 'google-cloud').resolveCall(41n)).rejects.toThrow(
      TtsCallConfigurationError,
    );
  });

  it('비활성이면 TTS_PROVIDER를 해석하지 않는다', async () => {
    const harness = prismaHarness([]);

    await expect(service(harness, 'google-cloud').resolveCall(41n)).resolves.toEqual({
      enabled: false,
      reason: 'DISABLED',
    });
  });

  it('orderId가 양수 BIGINT가 아니면 거절한다', async () => {
    const harness = prismaHarness();

    await expect(service(harness).resolveCall(0n)).rejects.toThrow(TtsCallInputError);
    await expect(service(harness).resolveCall(-1n)).rejects.toThrow(TtsCallInputError);
    expect(harness.cafeSetting.findMany).not.toHaveBeenCalled();
  });

  it('DB 오류는 도메인 오류로 감싼다', async () => {
    const harness = prismaHarness();
    harness.cafeOrder.findFirst.mockRejectedValue(new Error('connection lost'));

    await expect(service(harness).resolveCall(41n)).rejects.toThrow(TtsCallUnavailableError);
  });

  it('설정 조회 DB 오류도 도메인 오류로 감싼다', async () => {
    const harness = prismaHarness();
    harness.cafeSetting.findMany.mockRejectedValue(new Error('connection lost'));

    await expect(service(harness).resolveCall(41n)).rejects.toThrow(TtsCallUnavailableError);
  });
});
