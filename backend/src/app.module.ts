import { Module } from '@nestjs/common';

import { ChurchModule } from '@/church';
import { AppConfigModule } from '@/common/config';
import { PrismaModule } from '@/common/database';
import { FilesModule } from '@/common/files';
import { HttpContractModule } from '@/common/http';
import { RealtimeModule } from '@/common/realtime';
import { IdentityModule } from '@/identity';
import { JraumModule } from '@/jraum';

@Module({
  imports: [
    AppConfigModule,
    HttpContractModule,
    PrismaModule,
    FilesModule,
    IdentityModule,
    ChurchModule,
    JraumModule,
    RealtimeModule,
  ],
})
export class AppModule {}
