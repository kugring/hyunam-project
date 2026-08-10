import { Module } from '@nestjs/common';

import { ChurchModule } from '@/church';
import { AppConfigModule } from '@/common/config';
import { PrismaModule } from '@/common/database';
import { FilesModule } from '@/common/files';
import { HttpContractModule } from '@/common/http';
import { RealtimeModule } from '@/common/realtime';
import { IdentityModule } from '@/identity';
import { JraumModule } from '@/jraum';
import { WorshipModule } from '@/worship';

@Module({
  imports: [
    AppConfigModule,
    HttpContractModule,
    PrismaModule,
    FilesModule,
    IdentityModule,
    ChurchModule,
    JraumModule,
    WorshipModule,
    RealtimeModule,
  ],
})
export class AppModule {}
