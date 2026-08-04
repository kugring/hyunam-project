import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { AuthUser } from './auth.types';
import { PasswordLoginDto, PinLoginDto, RegisterDto } from './dto/auth.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Post('login')
  @HttpCode(200)
  login(@Body() dto: PasswordLoginDto) {
    return this.auth.loginPassword(dto.identifier, dto.password);
  }

  @Post('pin')
  @HttpCode(200)
  pin(@Body() dto: PinLoginDto) {
    return this.auth.loginPin(dto.pin);
  }

  @Post('guest')
  @HttpCode(200)
  guest() {
    return this.auth.guestSession();
  }

  @Post('logout')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  logout() {
    // 클라이언트 토큰 삭제. 서버 블랙리스트 없음(정책 §4.5).
    return { ok: true };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }
}
