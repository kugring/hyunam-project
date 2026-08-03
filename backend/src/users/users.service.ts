import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { pinLookup } from '../auth/pin.util';
import { PrismaService } from '../prisma/prisma.service';
import { UserFilterDto } from './dto/user-filter.dto';

@Injectable()
export class UsersService {
  private readonly pinSecret: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.pinSecret = config.get<string>('PIN_LOOKUP_SECRET', '');
  }

  /** 회원 목록 + 필터 (§3.7.4). */
  async list(q: UserFilterDto) {
    const where: Prisma.UserWhereInput = {};
    if (q.pin) {
      const u = await this.prisma.user.findUnique({
        where: { pin_lookup: pinLookup(q.pin, this.pinSecret) },
        select: { id: true },
      });
      where.id = u?.id ?? '__none__';
    } else {
      if (q.name) where.name = { contains: q.name };
      if (q.nickname) where.nickname = { contains: q.nickname };
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        skip: q.skip,
        take: q.limit,
        orderBy: { [q.sort ?? 'created_at']: q.order ?? 'desc' },
        select: {
          id: true,
          name: true,
          nickname: true,
          point: true,
          role: true,
          is_active: true,
          is_staff: true,
          department_id: true,
          is_group_account: true,
        },
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items, total, page: q.page, limit: q.limit };
  }

  // TODO: create(대리 등록, department_id·is_group_account 포함), update, resetPin — CAFE_KEEPER
}
