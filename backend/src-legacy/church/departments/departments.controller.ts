import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { MediaStaffGuard } from '../../auth/guards/media-staff.guard';
import { DepartmentsService, UpsertDepartmentDto } from './departments.service';

@Controller('church/departments')
@UseGuards(JwtAuthGuard, MediaStaffGuard)
export class DepartmentsController {
  constructor(private readonly departments: DepartmentsService) {}

  @Get()
  list() {
    return this.departments.list();
  }

  @Get(':id/members')
  members(@Param('id') id: string) {
    return this.departments.members(id);
  }

  @Post()
  create(@Body() dto: UpsertDepartmentDto) {
    return this.departments.create(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpsertDepartmentDto) {
    return this.departments.update(id, dto);
  }
}
