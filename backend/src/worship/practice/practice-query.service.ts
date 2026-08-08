import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PracticeRoomStatus } from '@prisma/client';

import { PrismaService } from '@/common/database';
import { canAccessWorshipTeam } from '@/common/worship-access';
import { PermissionGrantService } from '@/identity/auth';
import { PositionLevelService } from '@/identity/positions';

export interface PracticeRoomItemView {
  id: string;
  cue_id: string;
  current_version_id: string | null;
  title_snapshot: string;
  artist_snapshot: string | null;
  sort_order: number;
  performance_key: string | null;
  item_note: string | null;
  /** 악보 바이트는 `GET /files/:id/download`로 따로 받는다. */
  source_file_id: string | null;
}

export interface PracticeRoomView {
  id: string;
  set_list_id: string;
  status: PracticeRoomStatus;
  opened_at: string;
  closed_at: string | null;
  items: PracticeRoomItemView[];
}

@Injectable()
export class PracticeQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
    private readonly positionLevelService: PositionLevelService,
  ) {}

  async getRoom(actorUserId: bigint, practiceRoomId: bigint): Promise<PracticeRoomView> {
    const room = await this.prisma.practiceRoom.findFirst({
      where: { id: practiceRoomId, deleted_at: null },
      select: {
        id: true,
        set_list_id: true,
        status: true,
        opened_at: true,
        closed_at: true,
        setList: { select: { worship_team_id: true } },
        items: {
          where: { deleted_at: null },
          select: {
            id: true,
            cue_id: true,
            current_version_id: true,
            currentVersion: {
              select: {
                title_snapshot: true,
                artist_snapshot: true,
                sort_order: true,
                performance_key: true,
                item_note: true,
                source_file_id: true,
              },
            },
          },
        },
      },
    });
    if (room === null) throw new NotFoundException('연습방을 찾을 수 없습니다.');

    const allowed = await canAccessWorshipTeam({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      positionLevelService: this.positionLevelService,
      userId: actorUserId,
      worshipTeamId: room.setList.worship_team_id,
    });
    if (!allowed) throw new ForbiddenException('연습방 참가 권한이 없습니다.');

    const items: PracticeRoomItemView[] = room.items
      .map((item) => ({
        id: item.id.toString(),
        cue_id: item.cue_id.toString(),
        current_version_id:
          item.current_version_id === null ? null : item.current_version_id.toString(),
        title_snapshot: item.currentVersion?.title_snapshot ?? '(제목 없음)',
        artist_snapshot: item.currentVersion?.artist_snapshot ?? null,
        sort_order: item.currentVersion?.sort_order ?? 0,
        performance_key: item.currentVersion?.performance_key ?? null,
        item_note: item.currentVersion?.item_note ?? null,
        source_file_id:
          item.currentVersion?.source_file_id === null ||
          item.currentVersion?.source_file_id === undefined
            ? null
            : item.currentVersion.source_file_id.toString(),
      }))
      // 스냅샷 시점의 콘티 순서를 그대로 쓴다. 원본이 나중에 바뀌어도 방 안 순서는 고정이다.
      .sort((a, b) => a.sort_order - b.sort_order);

    return {
      id: room.id.toString(),
      set_list_id: room.set_list_id.toString(),
      status: room.status,
      opened_at: room.opened_at.toISOString(),
      closed_at: room.closed_at === null ? null : room.closed_at.toISOString(),
      items,
    };
  }
}
