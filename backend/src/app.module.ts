import { Module } from '@nestjs/common';

import { AppConfigModule } from '@/common/config';
import { PrismaModule } from '@/common/database';
import { AuthModule } from '@/identity/auth';

@Module({
  imports: [AppConfigModule, PrismaModule, AuthModule],
})
export class AppModule {}
