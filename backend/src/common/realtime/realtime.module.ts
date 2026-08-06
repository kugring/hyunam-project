import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { IdentityModule } from '@/identity';
import { JraumModule } from '@/jraum';

import { KioskClientTokenService } from './kiosk-client-token.service';
import { RealtimeAuthService } from './realtime-auth.service';
import { RealtimeGateway } from './realtime.gateway';
import { RealtimeRoomAccessService } from './realtime-room-access.service';

@Module({
  imports: [IdentityModule, JraumModule, JwtModule.register({})],
  providers: [
    KioskClientTokenService,
    RealtimeAuthService,
    RealtimeRoomAccessService,
    RealtimeGateway,
  ],
  exports: [KioskClientTokenService, RealtimeAuthService, RealtimeRoomAccessService],
})
export class RealtimeModule {}
