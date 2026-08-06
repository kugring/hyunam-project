import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { OutboxModule, OUTBOX_PUBLISHER } from '@/common/outbox';
import { IdentityModule } from '@/identity';
import { JraumModule } from '@/jraum';
import { WorshipModule } from '@/worship';

import { KioskClientTokenService } from './kiosk-client-token.service';
import { PracticeRealtimeGateway } from './practice-realtime.gateway';
import { RealtimeAuthService } from './realtime-auth.service';
import { RealtimeEmitterModule } from './realtime-emitter.module';
import { RealtimeGateway } from './realtime.gateway';
import { RealtimeRoomAccessService } from './realtime-room-access.service';
import { SocketIoOutboxPublisher } from './socket-io-outbox.publisher';

@Module({
  imports: [
    IdentityModule,
    JraumModule,
    WorshipModule,
    JwtModule.register({}),
    RealtimeEmitterModule,
    OutboxModule.register(
      {
        provide: OUTBOX_PUBLISHER,
        useClass: SocketIoOutboxPublisher,
      },
      { imports: [RealtimeEmitterModule, JraumModule] },
    ),
  ],
  providers: [
    KioskClientTokenService,
    RealtimeAuthService,
    RealtimeRoomAccessService,
    RealtimeGateway,
    PracticeRealtimeGateway,
  ],
  exports: [
    KioskClientTokenService,
    RealtimeAuthService,
    RealtimeRoomAccessService,
    RealtimeEmitterModule,
  ],
})
export class RealtimeModule {}
