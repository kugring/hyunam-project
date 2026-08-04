import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { AllowAuthMethods } from '../auth/decorators/auth-method.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { AuthUser } from '../auth/auth.types';
import { AuthMethodGuard } from '../auth/guards/auth-method.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { OrderFilterDto } from './dto/order-filter.dto';
import { PostPointOrderDto } from './dto/post-point-order.dto';
import { OrdersService } from './orders.service';

class ReasonDto {
  reason?: string;
}

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  /** 포인트 주문 — USER + pin. 응답에 queue_ahead 포함. */
  @Post('point')
  @UseGuards(JwtAuthGuard, AuthMethodGuard)
  @AllowAuthMethods('pin')
  postPoint(@CurrentUser() user: AuthUser, @Body() dto: PostPointOrderDto) {
    return this.orders.createPointOrder(user.id, dto);
  }

  /** 사용자 PENDING 취소 — USER + pin. */
  @Post(':id/cancel')
  @UseGuards(JwtAuthGuard, AuthMethodGuard)
  @AllowAuthMethods('pin')
  cancel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.orders.cancelByUser(user.id, id);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  mine(@CurrentUser() user: AuthUser) {
    return this.orders.listMine(user.id);
  }

  @Get(':id/queue')
  @UseGuards(JwtAuthGuard)
  async queue(@Param('id') id: string) {
    return { queue_ahead: await this.orders.queueAhead(id) };
  }

  // ── 카페지기 ──────────────────────────────────
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  adminList(@Query() q: OrderFilterDto) {
    return this.orders.adminList(q);
  }

  @Patch(':id/approve')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  approve(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: ReasonDto) {
    return this.orders.approve(id, user.id, dto.reason);
  }

  @Patch(':id/cancel')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  keeperCancel(@Param('id') id: string, @Body() dto: ReasonDto) {
    return this.orders.cancelByKeeper(id, dto.reason);
  }

  @Patch(':id/refund')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  refund(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: ReasonDto) {
    return this.orders.refund(id, user.id, dto.reason);
  }

  @Patch(':id/undo-refund')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CAFE_KEEPER)
  undoRefund(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.orders.undoRefund(id, user.id);
  }

  // TODO: GET /orders (관리 목록 + 필터 §3.7.1), GET /orders/:id/tts
}
