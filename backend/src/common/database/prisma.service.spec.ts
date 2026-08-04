import { ConfigService } from '@nestjs/config';

import { type AppEnvironment, validateEnvironment } from '@/common/config';

import { PrismaService } from './prisma.service';

function testConfig(): ConfigService<AppEnvironment, true> {
  return new ConfigService<AppEnvironment, true>(validateEnvironment({ NODE_ENV: 'test' }));
}

describe('PrismaService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('base client와 별도의 active read client를 제공한다', () => {
    const service = new PrismaService(testConfig());

    expect(service.activeClient).toBeDefined();
    expect(service.activeClient).not.toBe(service);
  });

  it('test 환경에서는 DB 수명주기를 호출하지 않는다', async () => {
    const service = new PrismaService(testConfig());
    const connect = jest.spyOn(service, '$connect');
    const disconnect = jest.spyOn(service, '$disconnect');

    await service.onModuleInit();
    await service.onModuleDestroy();

    expect(connect).not.toHaveBeenCalled();
    expect(disconnect).not.toHaveBeenCalled();
  });

  it('test 이외 환경에서는 Nest 수명주기에 연결과 종료를 위임한다', async () => {
    const values: Partial<AppEnvironment> = {
      NODE_ENV: 'development',
      DATABASE_URL: 'mysql://user:password@localhost:3306/hyunam',
    };
    const config = {
      get: jest.fn((key: keyof AppEnvironment) => values[key]),
    } as unknown as ConfigService<AppEnvironment, true>;
    const service = new PrismaService(config);
    const connect = jest.spyOn(service, '$connect').mockResolvedValue();
    const disconnect = jest.spyOn(service, '$disconnect').mockResolvedValue();

    await service.onModuleInit();
    await service.onModuleDestroy();

    expect(connect).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});
