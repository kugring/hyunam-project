import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';

import type { AppEnvironment } from '@/common/config';
import { ACCESS_TOKEN_SECURITY_SCHEME, type RequestWithId } from '@/common/http';
import { UserOAuthAccountService } from '@/identity/users';

import { AuthMeService } from './auth-me.service';
import { CurrentPrincipal, type AuthPrincipal } from './auth-principal';
import type { JwtTokenPair } from './auth.types';
import {
  AuthMeResponseDto,
  AuthTokenResponseDto,
  LogoutAllResponseDto,
  LogoutResponseDto,
  RefreshTokenBodyDto,
} from './dto/auth.dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { OAuthProviderAdapterService } from './oauth-provider-adapter.service';
import { isOAuthProviderSlug, parseOAuthProvider } from './oauth-provider';
import {
  clearOAuthStateCookie,
  issueOAuthStateCookie,
  verifyOAuthStateCookie,
} from './oauth-state-cookie';
import { UserSessionService } from './user-session.service';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly oauthAdapter: OAuthProviderAdapterService,
    private readonly userOAuthAccountService: UserOAuthAccountService,
    private readonly userSessionService: UserSessionService,
    private readonly authMeService: AuthMeService,
    private readonly configService: ConfigService<AppEnvironment, true>,
  ) {}

  @Get(':provider/start')
  @ApiOperation({ summary: 'OAuth 시작 — provider로 302 redirect' })
  @ApiParam({ name: 'provider', enum: ['kakao', 'naver', 'google'] })
  start(@Param('provider') provider: string, @Res() response: Response): void {
    const oauthProvider = this.parseProvider(provider);
    const state = issueOAuthStateCookie(response);
    const url = this.oauthAdapter.buildAuthorizationUrl(oauthProvider, state);
    response.redirect(302, url);
  }

  @Get(':provider/callback')
  @ApiOperation({
    summary: 'OAuth callback — 기본 JSON 토큰, OAUTH_SUCCESS_REDIRECT가 있으면 302',
  })
  @ApiParam({ name: 'provider', enum: ['kakao', 'naver', 'google'] })
  @ApiOkResponse({ type: AuthTokenResponseDto })
  async callback(
    @Param('provider') provider: string,
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    // redirect·envelope를 직접 쓰므로 interceptor를 우회한다(@Res 전용 모드).
    const oauthProvider = this.parseProvider(provider);
    if (typeof code !== 'string' || code.length === 0) {
      throw new BadRequestException('OAuth authorization code가 필요합니다.');
    }
    if (typeof state !== 'string' || !verifyOAuthStateCookie(request, state)) {
      throw new BadRequestException('OAuth state가 유효하지 않습니다.');
    }

    const profile = await this.oauthAdapter.completeAuthorization({
      provider: oauthProvider,
      code,
      state,
    });
    const identity = await this.userOAuthAccountService.resolveOrCreate(profile);
    const tokens = await this.userSessionService.createSession(identity.userId, {
      userAgent: requestHeader(request, 'user-agent'),
      ipAddress: request.ip,
    });
    clearOAuthStateCookie(response);

    const body = toTokenResponse(tokens);
    const redirectBase = this.configService.get('OAUTH_SUCCESS_REDIRECT', { infer: true });
    if (redirectBase !== undefined && redirectBase.length > 0) {
      const target = new URL(redirectBase);
      target.searchParams.set('access_token', body.access_token);
      target.searchParams.set('refresh_token', body.refresh_token);
      target.searchParams.set('token_type', body.token_type);
      target.searchParams.set('expires_in', String(body.expires_in));
      response.redirect(302, target.toString());
      return;
    }

    const requestId = (request as RequestWithId).requestId;
    response.status(200).json({ data: body, meta: { request_id: requestId } });
  }

  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'refresh token으로 access 갱신' })
  @ApiOkResponse({ type: AuthTokenResponseDto })
  async refresh(@Body() body: RefreshTokenBodyDto): Promise<AuthTokenResponseDto> {
    const tokens = await this.userSessionService.rotateRefreshToken(body.refresh_token);
    return toTokenResponse(tokens);
  }

  @Post('logout')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @ApiOperation({ summary: '현재 세션 폐기' })
  @ApiOkResponse({ type: LogoutResponseDto })
  async logout(@CurrentPrincipal() principal: AuthPrincipal): Promise<LogoutResponseDto> {
    const revoked = await this.userSessionService.revokeSession(
      principal.userId,
      principal.sessionId,
    );
    return { revoked };
  }

  @Post('logout-all')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @ApiOperation({ summary: '모든 세션 폐기' })
  @ApiOkResponse({ type: LogoutAllResponseDto })
  async logoutAll(@CurrentPrincipal() principal: AuthPrincipal): Promise<LogoutAllResponseDto> {
    const revoked_count = await this.userSessionService.revokeAllSessions(principal.userId);
    return { revoked_count };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @ApiOperation({ summary: '현재 User·직책·권한 요약' })
  @ApiOkResponse({ type: AuthMeResponseDto })
  me(@CurrentPrincipal() principal: AuthPrincipal) {
    return this.authMeService.getMe(principal.userId);
  }

  private parseProvider(provider: string) {
    if (!isOAuthProviderSlug(provider)) {
      throw new BadRequestException('지원하지 않는 OAuth provider입니다.');
    }
    return parseOAuthProvider(provider);
  }
}

function toTokenResponse(tokens: JwtTokenPair): AuthTokenResponseDto {
  const expiresInMs = tokens.accessExpiresAt.getTime() - Date.now();
  return {
    access_token: tokens.accessToken,
    refresh_token: tokens.refreshToken,
    token_type: 'Bearer',
    expires_in: Math.max(1, Math.floor(expiresInMs / 1_000)),
  };
}

function requestHeader(request: Request, name: string): string | undefined {
  const value = request.headers[name];
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  return undefined;
}
