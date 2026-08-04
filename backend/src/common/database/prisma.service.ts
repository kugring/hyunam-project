import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, PrismaClient } from '@prisma/client';

import type { AppEnvironment } from '@/common/config';
import { activeRecordsExtension } from '@/common/persistence';

function createPrismaOptions(databaseUrl: string | undefined): Prisma.PrismaClientOptions {
  if (databaseUrl === undefined) return {};

  return {
    datasources: {
      db: { url: databaseUrl },
    },
  };
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  readonly activeClient = this.$extends(activeRecordsExtension);

  private readonly connectOnStartup: boolean;

  constructor(config: ConfigService<AppEnvironment, true>) {
    super(createPrismaOptions(config.get('DATABASE_URL', { infer: true })));
    this.connectOnStartup = config.get('NODE_ENV', { infer: true }) !== 'test';
  }

  async onModuleInit(): Promise<void> {
    if (this.connectOnStartup) {
      await this.$connect();
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.connectOnStartup) {
      await this.$disconnect();
    }
  }
}
