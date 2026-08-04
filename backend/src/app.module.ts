import { Module } from '@nestjs/common';

import { ChurchModule } from '@/church';
import { AppConfigModule } from '@/common/config';
import { PrismaModule } from '@/common/database';
import { FilesModule } from '@/common/files';
import { IdentityModule } from '@/identity';
import { JraumModule } from '@/jraum';

@Module({
  imports: [
    AppConfigModule,
    PrismaModule,
    FilesModule,
    IdentityModule,
    ChurchModule,
    JraumModule,
  ],
})
export class AppModule {}
