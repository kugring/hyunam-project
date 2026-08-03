import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { AllowAuthMethods } from '../auth/decorators/auth-method.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { AuthUser } from '../auth/auth.types';
import { AuthMethodGuard } from '../auth/guards/auth-method.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ChargeFilterDto, LedgerFilterDto } from './dto/point-filter.dto';
import { ChargeReasonDto, DirectChargeDto, RequestChargeDto } from './dto/point.dto';
import { PointsService } from './points.service';

@Controller('points')
export class PointsController {
  constructor(private readonly points: PointsService) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  balance(@CurrentUser() user: AuthUser) {
    return this.points.balance(user.id);
  }

  @Get('history')
  @UseGuards(JwtAuthGuard)
  history(@CurrentUser() user: AuthUser) {
    return this.points.historyMine(user.id);
  }

  // ── 충전 (USER + pin) ─────────────────────────
  @Post('charges')
  @UseGuards(JwtAuthGuard, AuthMethodGuard)
  @AllowAuthMethods('pin')
  request(@CurrentUser() user: AuthUser, @Body() dto: RequestChargeDto) {
    return this.points.requestCharge(user.id, dto.amount);
  }

  @Post('charges/:id/cancel')
  @UseGuards(JwtAuthGuard, AuthMethodGuard)
  @AllowAuthMethods('pin')
  cancel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.points.cancelCharge(user.id, id);
  }

  @Get('charges/me')
  @UseGuards(JwtAuthGuard, AuthMethodGuard)
  @AllowAuthMethods('pin')
  mine(@CurrentUser() user: AuthUser) {
    return this.points.chargesMine(user.id);
  }

  @Get('weekly-free/availability')
  @UseGuards(JwtAuthGuard, AuthMethodGuard)
  @AllowAuthMethods('pin')
  weeklyFree(@CurrentUser() user: AuthUser) {
    return this.points.weeklyFreeAvailability(user.id);
  }

  // ── 카페지기 ──────────────────────────────────
  @Get('charges/pending')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  pending() {
    return this.points.pendingCharges();
  }

  @Patch('charges/:id/approve')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  approve(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.points.approveCharge(user.id, id);
  }

  @Patch('charges/:id/decline')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  decline(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: ChargeReasonDto) {
    return this.points.declineCharge(user.id, id, dto.reason);
  }

  @Post('charges/direct')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  direct(@CurrentUser() user: AuthUser, @Body() dto: DirectChargeDto) {
    return this.points.directCharge(user.id, dto.user_id, dto.amount, dto.reason);
  }

  @Get('charges')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  chargesAdmin(@Query() q: ChargeFilterDto) {
    return this.points.chargesAdmin(q);
  }

  @Get('history/admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  ledgerAdmin(@Query() q: LedgerFilterDto) {
    return this.points.ledgerAdmin(q);
  }
}
