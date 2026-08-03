import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { OAuthController } from './oauth.controller';
import { OAuthService } from './oauth.service';
import { PinLockService } from './pin-lock.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { AuthMethodGuard } from './guards/auth-method.guard';
import { MediaStaffGuard } from './guards/media-staff.guard';
import { MediaStaffOrLeaderGuard } from './guards/media-staff-or-leader.guard';
import { NoticeManagerGuard } from './guards/notice-manager.guard';
import { AnyTeamLeaderGuard } from './guards/any-team-leader.guard';
import { TeamMemberGuard } from './guards/team-member.guard';
import { TeamLeaderGuard } from './guards/team-leader.guard';

/**
 * 인증 모듈. 가드 6종을 provider로 등록·export해서 다른 도메인 모듈이
 * AuthModule을 import하면 @UseGuards(...)로 바로 쓸 수 있게 한다.
 */
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET'),
      }),
    }),
    ConfigModule,
  ],
  controllers: [AuthController, OAuthController],
  providers: [
    AuthService,
    OAuthService,
    PinLockService,
    JwtAuthGuard,
    RolesGuard,
    AuthMethodGuard,
    MediaStaffGuard,
    MediaStaffOrLeaderGuard,
    NoticeManagerGuard,
    AnyTeamLeaderGuard,
    TeamMemberGuard,
    TeamLeaderGuard,
  ],
  exports: [
    AuthService,
    JwtModule,
    JwtAuthGuard,
    RolesGuard,
    AuthMethodGuard,
    MediaStaffGuard,
    MediaStaffOrLeaderGuard,
    NoticeManagerGuard,
    AnyTeamLeaderGuard,
    TeamMemberGuard,
    TeamLeaderGuard,
  ],
})
export class AuthModule {}
