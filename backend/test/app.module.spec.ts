import { Test } from '@nestjs/testing';

import { AppModule } from '@/app.module';

describe('AppModule', () => {
  it('DB나 외부 인프라 없이 애플리케이션 모듈을 구성한다', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    expect(moduleRef.get(AppModule)).toBeInstanceOf(AppModule);
    await moduleRef.close();
  });
});
