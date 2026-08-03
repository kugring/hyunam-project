import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { AuthUser } from '../../auth/auth.types';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { MediaStaffGuard } from '../../auth/guards/media-staff.guard';
import {
  CreateWorshipMaterialDto,
  UpdateWorshipMaterialDto,
} from './worship-materials.dto';
import { WorshipMaterialsService } from './worship-materials.service';

@Controller('church/worship-materials')
export class WorshipMaterialsController {
  constructor(private readonly service: WorshipMaterialsService) {}

  @Get()
  list() {
    return this.service.list();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, MediaStaffGuard)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateWorshipMaterialDto) {
    return this.service.create(user.id, dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, MediaStaffGuard)
  update(@Param('id') id: string, @Body() dto: UpdateWorshipMaterialDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, MediaStaffGuard)
  remove(@Param('id') id: string) {
    return this.service.deactivate(id);
  }
}
