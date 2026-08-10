import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { AppEnvironment } from '@/common/config';

import { OutboxDispatcher } from './outbox-dispatcher.service';
import { OUTBOX_DISPATCH_OPTIONS, type OutboxDispatchOptions } from './outbox.types';

@Injectable()
export class OutboxPoller implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(OutboxPoller.name);
  private timer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly dispatcher: OutboxDispatcher,
    private readonly config: ConfigService<AppEnvironment, true>,
    @Inject(OUTBOX_DISPATCH_OPTIONS) private readonly options: OutboxDispatchOptions,
  ) {}

  onApplicationBootstrap(): void {
    if (this.config.get('NODE_ENV', { infer: true }) === 'test') return;
    this.timer = setInterval(() => void this.dispatchSafely(), this.options.pollIntervalMs);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer !== undefined) clearInterval(this.timer);
    this.timer = undefined;
  }

  private async dispatchSafely(): Promise<void> {
    try {
      await this.dispatcher.dispatchOnce();
    } catch (error) {
      const errorName = error instanceof Error ? error.name : 'UnknownError';
      this.logger.error(`Outbox dispatch 실패: ${errorName}`);
    }
  }
}
