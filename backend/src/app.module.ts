import { Module } from '@nestjs/common';

import { AppConfigModule } from '@/common/config';
import { PrismaModule } from '@/common/database';
import { FilesModule } from '@/common/files';
import { IdentityModule } from '@/identity';

@Module({
  imports: [AppConfigModule, PrismaModule, FilesModule, IdentityModule],
})
export class AppModule {}
