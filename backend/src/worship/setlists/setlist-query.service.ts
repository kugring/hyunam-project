import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { CueKind, PracticeRoomStatus } from '@prisma/client';

import { PrismaService } from '@/common/database';
import { canAccessWorshipTeam } from '@/common/worship-access';
import { PermissionGrantService } from '@/identity/auth';
import { PositionLevelService } from '@/identity/positions';

export interface TrackStepView {
  id: string;
  sort_order: number;
  part_id: string | null;
  part_code: string | null;
  label: string | null;
  repeat_count: number;
  note: string | null;
}

export interface CueView {
  id: string;
  sort_order: number;
  kind: CueKind;
  song_id: string | null;
  song_title: string | null;
  rendition_id: string | null;
  rendition_artist: string | null;
  performance_key: string | null;
  moment_type: string | null;
  content: string | null;
  assigned_user_id: string | null;
  exit_type: string;
  exit_key: string | null;
  exit_note: string | null;
  duration_seconds: number | null;
  note: string | null;
  track_steps: TrackStepView[];
}

export interface SetListView {
  id: string;
  praise_id: string | null;
  worship_team_id: string;
  title: string;
  note: string | null;
  /** 지금 열려 있는 연습방. 없으면 `null`이고 인도자가 열 수 있다. */
  open_practice_room_id: string | null;
  cues: CueView[];
  /** 저장하지 않고 파생한다. `NULL`은 합에서 빼되 개수를 따로 알린다. */
  total_duration_seconds: number;
  duration_unknown_count: number;
}

@Injectable()
export class SetListQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionGrantService: PermissionGrantService,
    private readonly positionLevelService: PositionLevelService,
  ) {}

  async getByPraise(actorUserId: bigint, praiseId: bigint): Promise<SetListView> {
    const setList = await this.prisma.setList.findFirst({
      where: { praise_id: praiseId, deleted_at: null },
      select: { id: true },
    });
    if (setList === null) throw new NotFoundException('콘티를 찾을 수 없습니다.');
    return this.getSetList(actorUserId, setList.id);
  }

  async getSetList(actorUserId: bigint, setListId: bigint): Promise<SetListView> {
    const row = await this.prisma.setList.findFirst({
      where: { id: setListId, deleted_at: null },
      select: {
        id: true,
        praise_id: true,
        worship_team_id: true,
        title: true,
        note: true,
        /*
         * 열린 연습방을 콘티 응답에 함께 싣는다. 목록 라우트를 따로 두지 않는 이유는
         * 콘티를 볼 때 항상 같이 궁금한 값이고, 라우트를 늘리면 화면이 콘티와 방을
         * 두 번 물어야 하기 때문이다. 방은 콘티당 하나만 열려 있으면 된다.
         */
        practiceRooms: {
          where: { status: PracticeRoomStatus.OPEN, deleted_at: null },
          orderBy: [{ id: 'desc' }],
          take: 1,
          select: { id: true },
        },
        cues: {
          where: { deleted_at: null },
          orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            sort_order: true,
            kind: true,
            song_id: true,
            rendition_id: true,
            performance_key: true,
            moment_type: true,
            content: true,
            assigned_user_id: true,
            exit_type: true,
            exit_key: true,
            exit_note: true,
            duration_seconds: true,
            note: true,
            song: { select: { primary_title: true } },
            rendition: { select: { artist: true } },
            trackSteps: {
              where: { deleted_at: null },
              orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
              select: {
                id: true,
                sort_order: true,
                part_id: true,
                label: true,
                repeat_count: true,
                note: true,
                part: { select: { code: true } },
              },
            },
          },
        },
      },
    });
    if (row === null) throw new NotFoundException('콘티를 찾을 수 없습니다.');
    await this.requireAccess(actorUserId, row.worship_team_id);

    const cues: CueView[] = row.cues.map((cue) => ({
      id: cue.id.toString(),
      sort_order: cue.sort_order,
      kind: cue.kind,
      song_id: cue.song_id === null ? null : cue.song_id.toString(),
      song_title: cue.song?.primary_title ?? null,
      rendition_id: cue.rendition_id === null ? null : cue.rendition_id.toString(),
      rendition_artist: cue.rendition?.artist ?? null,
      performance_key: cue.performance_key,
      moment_type: cue.moment_type,
      content: cue.content,
      assigned_user_id:
        cue.assigned_user_id === null ? null : cue.assigned_user_id.toString(),
      exit_type: cue.exit_type,
      exit_key: cue.exit_key,
      exit_note: cue.exit_note,
      duration_seconds: cue.duration_seconds,
      note: cue.note,
      track_steps: cue.trackSteps.map((step) => ({
        id: step.id.toString(),
        sort_order: step.sort_order,
        part_id: step.part_id === null ? null : step.part_id.toString(),
        part_code: step.part?.code ?? null,
        label: step.label,
        repeat_count: step.repeat_count,
        note: step.note,
      })),
    }));

    return {
      id: row.id.toString(),
      praise_id: row.praise_id === null ? null : row.praise_id.toString(),
      worship_team_id: row.worship_team_id.toString(),
      title: row.title,
      note: row.note,
      open_practice_room_id: row.practiceRooms[0]?.id.toString() ?? null,
      cues,
      total_duration_seconds: cues.reduce((sum, cue) => sum + (cue.duration_seconds ?? 0), 0),
      duration_unknown_count: cues.filter((cue) => cue.duration_seconds === null).length,
    };
  }

  /** 템플릿 목록. `praise_id`가 `NULL`인 콘티만 본다. */
  async listTemplates(
    actorUserId: bigint,
    worshipTeamId: bigint,
  ): Promise<{ items: Array<{ id: string; title: string; note: string | null }> }> {
    await this.requireAccess(actorUserId, worshipTeamId);
    const rows = await this.prisma.setList.findMany({
      where: { worship_team_id: worshipTeamId, praise_id: null, deleted_at: null },
      orderBy: [{ id: 'desc' }],
      select: { id: true, title: true, note: true },
    });
    return {
      items: rows.map((row) => ({
        id: row.id.toString(),
        title: row.title,
        note: row.note,
      })),
    };
  }

  private async requireAccess(actorUserId: bigint, worshipTeamId: bigint): Promise<void> {
    const allowed = await canAccessWorshipTeam({
      prisma: this.prisma,
      permissionGrantService: this.permissionGrantService,
      positionLevelService: this.positionLevelService,
      userId: actorUserId,
      worshipTeamId,
    });
    if (!allowed) throw new ForbiddenException('찬양팀 열람 권한이 없습니다.');
  }
}
