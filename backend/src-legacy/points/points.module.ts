import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { ChargeTimeoutService } from './charge-timeout.service';
import { PointsController } from './points.controller';
import { PointsService } from './points.service';

@Module({
  imports: [AuthModule, RealtimeModule],
  controllers: [PointsController],
  providers: [PointsService, ChargeTimeoutService],
  exports: [PointsService],
})
export class PointsModule {}
