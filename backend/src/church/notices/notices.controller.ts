import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { AuthUser } from '../../auth/auth.types';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { NoticeManagerGuard } from '../../auth/guards/notice-manager.guard';
import { NoticesService, UpsertNoticeDto } from './notices.service';

@Controller('church/notices')
export class NoticesController {
  constructor(private readonly service: NoticesService) {}

  @Get()
  list() {
    return this.service.list();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, NoticeManagerGuard)
  create(@CurrentUser() user: AuthUser, @Body() dto: UpsertNoticeDto) {
    return this.service.create(user.id, dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, NoticeManagerGuard)
  update(@Param('id') id: string, @Body() dto: UpsertNoticeDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, NoticeManagerGuard)
  remove(@Param('id') id: string) {
    return this.service.deactivate(id);
  }
}
