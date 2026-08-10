import { Controller, Get, HttpStatus, Param, Query, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { Response } from 'express';
import { AppException } from '../common/exceptions/app.exception';
import { ResponseCode } from '../common/response-code';
import { OAuthService } from './oauth.service';

const SUPPORTED = ['kakao', 'naver', 'google'];

/**
 * 소셜 로그인 — 카카오/네이버/구글 (기술스펙 §3.1).
 * 표준 OAuth2 코드 흐름. 크레덴셜 미설정 provider는 NOT_IMPLEMENTED로 응답(부팅엔 영향 없음).
 */
@Controller('auth/oauth')
export class OAuthController {
  constructor(
    private readonly oauth: OAuthService,
    private readonly config: ConfigService,
  ) {}

  @Get(':provider')
  start(@Param('provider') provider: string, @Res() res: Response) {
    this.assertProvider(provider);
    const state = randomUUID(); // TODO: state를 세션/쿠키에 저장해 콜백에서 검증(CSRF)
    const url = this.oauth.buildAuthorizeUrl(provider, state);
    res.redirect(url);
  }

  @Get(':provider/callback')
  async callback(
    @Param('provider') provider: string,
    @Query('code') code: string,
    @Res() res: Response,
  ) {
    this.assertProvider(provider);
    if (!code) throw new AppException(ResponseCode.VALIDATION, HttpStatus.BAD_REQUEST, 'code 없음');
    const { token, onboarding_required } = await this.oauth.handleCallback(provider, code);
    // 프론트로 토큰 전달(해시 프래그먼트). 온보딩 필요 시 온보딩 화면으로.
    const frontend = this.config.get<string>('FRONTEND_URL', 'http://localhost:3000');
    const path = onboarding_required ? '/auth/onboarding' : '/auth/oauth/callback';
    res.redirect(`${frontend}${path}#token=${token}`);
  }

  private assertProvider(provider: string): void {
    if (!SUPPORTED.includes(provider)) {
      throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND, '지원하지 않는 provider');
    }
  }
}
