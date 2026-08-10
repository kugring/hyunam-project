import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { validateEnv } from './config/env.validation';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { TtsModule } from './tts/tts.module';
import { PointLedgerModule } from './points/point-ledger.module';
import { AuthModule } from './auth/auth.module';
import { RealtimeModule } from './realtime/realtime.module';
import { HealthModule } from './health/health.module';
import { UsersModule } from './users/users.module';
import { MenusModule } from './menus/menus.module';
import { OrdersModule } from './orders/orders.module';
import { PointsModule } from './points/points.module';
import { FilesModule } from './files/files.module';
import { ChurchModule } from './church/church.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ScheduleModule.forRoot(),
    // 인프라 (전역)
    PrismaModule,
    RedisModule,
    TtsModule,
    PointLedgerModule,
    // 공통
    AuthModule,
    RealtimeModule,
    HealthModule,
    // 카페
    UsersModule,
    MenusModule,
    OrdersModule,
    PointsModule,
    FilesModule,
    // 교회
    ChurchModule,
  ],
})
export class AppModule {}
