import { Module } from '@nestjs/common';

import { AppConfigModule } from '@/common/config';
import { PrismaModule } from '@/common/database';
import { FilesModule } from '@/common/files';
import { AuthModule } from '@/identity/auth';

@Module({
  imports: [AppConfigModule, PrismaModule, FilesModule, AuthModule],
})
export class AppModule {}
