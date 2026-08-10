import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { ResponseCode } from '../../common/response-code';
import { PrismaService } from '../../prisma/prisma.service';

export interface UpsertDepartmentDto {
  name?: string;
  description?: string;
  is_active?: boolean;
}

@Injectable()
export class DepartmentsService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.department.findMany({ where: { is_active: true }, orderBy: { name: 'asc' } });
  }

  members(departmentId: string) {
    return this.prisma.user.findMany({
      where: { department_id: departmentId, is_group_account: false },
      select: { id: true, name: true, nickname: true },
    });
  }

  create(dto: UpsertDepartmentDto) {
    if (!dto.name) throw new AppException(ResponseCode.VALIDATION, HttpStatus.BAD_REQUEST, 'name 필수');
    return this.prisma.department.create({
      data: { name: dto.name, description: dto.description ?? null },
    });
  }

  async update(id: string, dto: UpsertDepartmentDto) {
    const d = await this.prisma.department.findUnique({ where: { id } });
    if (!d) throw new AppException(ResponseCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    return this.prisma.department.update({
      where: { id },
      data: { name: dto.name, description: dto.description, is_active: dto.is_active },
    });
  }
}
