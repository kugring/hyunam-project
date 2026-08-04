import { Module } from '@nestjs/common';

import { AppConfigModule } from '@/common/config';
import { PrismaModule } from '@/common/database';

@Module({
  imports: [AppConfigModule, PrismaModule],
})
export class AppModule {}
