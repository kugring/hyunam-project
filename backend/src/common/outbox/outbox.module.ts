import {
  type DynamicModule,
  type ForwardReference,
  Module,
  type Provider,
  type Type,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { AppEnvironment } from '@/common/config';
import { PrismaModule } from '@/common/database';

import { OutboxDispatcher } from './outbox-dispatcher.service';
import { OutboxPoller } from './outbox-poller.service';
import {
  OUTBOX_DISPATCH_OPTIONS,
  OUTBOX_STORE,
  type OutboxDispatchOptions,
} from './outbox.types';
import { PrismaOutboxStore } from './prisma-outbox.store';

type OutboxImport = Type | DynamicModule | Promise<DynamicModule> | ForwardReference;

@Module({})
export class OutboxModule {
  static register(
    publisherProvider: Provider,
    options: { imports?: OutboxImport[] } = {},
  ): DynamicModule {
    return {
      module: OutboxModule,
      imports: [PrismaModule, ...(options.imports ?? [])],
      providers: [
        publisherProvider,
        { provide: OUTBOX_STORE, useClass: PrismaOutboxStore },
        {
          provide: OUTBOX_DISPATCH_OPTIONS,
          inject: [ConfigService],
          useFactory: (config: ConfigService<AppEnvironment, true>): OutboxDispatchOptions => {
            const pollIntervalMs = config.get('OUTBOX_POLL_INTERVAL_MS', { infer: true });
            return {
              pollIntervalMs,
              maxRetries: config.get('OUTBOX_MAX_RETRIES', { infer: true }),
              batchSize: 50,
              leaseMs: Math.max(30_000, pollIntervalMs * 5),
            };
          },
        },
        OutboxDispatcher,
        OutboxPoller,
      ],
      exports: [OutboxDispatcher],
    };
  }
}
