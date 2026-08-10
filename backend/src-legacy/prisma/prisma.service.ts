import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit(): Promise<void> {
    // 골격 단계: DB가 아직 준비되지 않아도 부팅은 되게 한다(연결 실패는 경고만).
    // 실제 쿼리 시점에는 Prisma가 재연결을 시도한다.
    try {
      await this.$connect();
      this.logger.log('MySQL 연결됨');
    } catch (err) {
      this.logger.warn(
        `MySQL 연결 실패 — DB가 준비되면 자동 재시도됩니다: ${(err as Error).message}`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
