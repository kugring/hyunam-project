import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { ACCESS_TOKEN_SECURITY_SCHEME, parseIdString } from '@/common/http';
import { CurrentPrincipal, JwtAuthGuard, type AuthPrincipal } from '@/identity/auth';

import {
  RequireWorshipLeader,
  RequireWorshipTeamAccess,
  WorshipLeaderGuard,
  WorshipTeamAccessGuard,
} from '../access';
import { AvailabilityService } from '../availability';
import { PraiseIdParamDto } from '../praises';
import { DeleteWorshipResponseDto, WorshipTeamIdParamDto } from '../teams';
import {
  AddLineupSlotBodyDto,
  AssignLineupSlotBodyDto,
  AvailabilityListResponseDto,
  AvailabilityMonthQueryDto,
  LineupDto,
  LineupIdParamDto,
  LineupSlotIdParamDto,
  PatchLineupBodyDto,
  ReplaceMonthAvailabilityBodyDto,
} from './dto/lineups.dto';
import { LineupQueryService } from './lineup-query.service';
import { LineupSlotService } from './lineup-slot.service';
import { LineupService } from './lineup.service';

@ApiTags('worship-lineups')
@ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
@UseGuards(JwtAuthGuard)
@Controller('worship')
export class LineupsController {
  constructor(
    private readonly queryService: LineupQueryService,
    private readonly lineupService: LineupService,
    private readonly slotService: LineupSlotService,
    private readonly availabilityService: AvailabilityService,
  ) {}

  @Get('praises/:praiseId/lineup')
  @ApiOperation({ summary: '편성 조회. 슬롯마다 그날 가용성을 함께 싣는다' })
  @ApiOkResponse({ type: LineupDto })
  getByPraise(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseIdParamDto,
  ): Promise<LineupDto> {
    return this.queryService.getByPraise(
      principal.userId,
      parseIdString(params.praiseId, 'praiseId'),
    ) as Promise<LineupDto>;
  }

  @Post('praises/:praiseId/lineup')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('praise', 'praiseId')
  @ApiOperation({ summary: '편성 생성 (인도자). 예배 1개당 1개' })
  @ApiOkResponse({ type: LineupDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: PraiseIdParamDto,
  ): Promise<LineupDto> {
    const praiseId = parseIdString(params.praiseId, 'praiseId');
    await this.lineupService.create({ actorUserId: principal.userId, praiseId });
    return this.queryService.getByPraise(principal.userId, praiseId) as Promise<LineupDto>;
  }

  @Patch('lineups/:lineupId')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('lineup', 'lineupId')
  @ApiOperation({ summary: '편성 상태·메모 수정 (인도자)' })
  @ApiOkResponse({ type: LineupDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: LineupIdParamDto,
    @Body() body: PatchLineupBodyDto,
  ): Promise<LineupDto> {
    const lineupId = parseIdString(params.lineupId, 'lineupId');
    await this.lineupService.update({
      actorUserId: principal.userId,
      lineupId,
      status: body.status,
      note: body.note,
    });
    return this.reloadByLineup(principal.userId, lineupId);
  }

  @Post('lineups/:lineupId/slots')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('lineup', 'lineupId')
  @ApiOperation({ summary: '편성 자리 추가 (인도자). user_id를 비우면 미정' })
  @ApiOkResponse({ type: LineupDto })
  async addSlot(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: LineupIdParamDto,
    @Body() body: AddLineupSlotBodyDto,
  ): Promise<LineupDto> {
    const lineupId = parseIdString(params.lineupId, 'lineupId');
    await this.slotService.add({
      actorUserId: principal.userId,
      lineupId,
      sessionRoleId: parseIdString(body.session_role_id, 'session_role_id'),
      userId:
        body.user_id === undefined || body.user_id === null
          ? null
          : parseIdString(body.user_id, 'user_id'),
      note: body.note,
    });
    return this.reloadByLineup(principal.userId, lineupId);
  }

  /**
   * 사람 배정. 가용성이 `UNAVAILABLE`·`MAYBE`여도 **저장을 막지 않는다**.
   * 경고는 응답의 각 슬롯 `availability_status`로 돌아간다.
   */
  @Patch('lineups/:lineupId/slots/:slotId')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('lineup', 'lineupId')
  @ApiOperation({ summary: '자리에 사람 배정·해제 (인도자). 가용성은 경고일 뿐 막지 않는다' })
  @ApiOkResponse({ type: LineupDto })
  async assignSlot(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: LineupSlotIdParamDto,
    @Body() body: AssignLineupSlotBodyDto,
  ): Promise<LineupDto> {
    const lineupId = parseIdString(params.lineupId, 'lineupId');
    await this.slotService.assign({
      actorUserId: principal.userId,
      lineupId,
      lineupSlotId: parseIdString(params.slotId, 'slotId'),
      userId:
        body.user_id === undefined || body.user_id === null
          ? null
          : parseIdString(body.user_id, 'user_id'),
      note: body.note,
    });
    return this.reloadByLineup(principal.userId, lineupId);
  }

  @Delete('lineups/:lineupId/slots/:slotId')
  @UseGuards(WorshipLeaderGuard)
  @RequireWorshipLeader('lineup', 'lineupId')
  @HttpCode(200)
  @ApiOperation({ summary: '편성 자리 제외 (인도자)' })
  @ApiOkResponse({ type: DeleteWorshipResponseDto })
  async removeSlot(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: LineupSlotIdParamDto,
  ): Promise<DeleteWorshipResponseDto> {
    await this.slotService.remove(
      {
        actorUserId: principal.userId,
        lineupId: parseIdString(params.lineupId, 'lineupId'),
        lineupSlotId: parseIdString(params.slotId, 'slotId'),
      },
      new Date(),
    );
    return { deleted: true };
  }

  @Get('teams/:id/availability')
  @UseGuards(WorshipTeamAccessGuard)
  @RequireWorshipTeamAccess('id')
  @ApiOperation({ summary: '팀 월별 가용성 (인도자가 편성 짤 때 본다)' })
  @ApiOkResponse({ type: AvailabilityListResponseDto })
  listAvailability(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: WorshipTeamIdParamDto,
    @Query() query: AvailabilityMonthQueryDto,
  ): Promise<AvailabilityListResponseDto> {
    return this.queryService.listAvailability({
      actorUserId: principal.userId,
      worshipTeamId: parseIdString(params.id, 'id'),
      year: query.year,
      month: query.month,
    }) as Promise<AvailabilityListResponseDto>;
  }

  /**
   * 본인 가용성 월 단위 입력.
   *
   * **Guard를 걸지 않는다.** 본인만 쓸 수 있다는 판정은 서비스가 하며,
   * 열람 Guard를 걸면 "볼 수 있는 사람은 쓸 수 있다"로 읽혀 오해를 부른다.
   */
  @Put('teams/:id/availability')
  @HttpCode(200)
  @ApiOperation({ summary: '본인 가용성 월 단위 교체 (본인만)' })
  @ApiOkResponse({ type: AvailabilityListResponseDto })
  async replaceAvailability(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: WorshipTeamIdParamDto,
    @Body() body: ReplaceMonthAvailabilityBodyDto,
  ): Promise<AvailabilityListResponseDto> {
    const worshipTeamId = parseIdString(params.id, 'id');
    await this.availabilityService.replaceMonth(
      {
        actorUserId: principal.userId,
        worshipTeamId,
        userId: principal.userId,
        year: body.year,
        month: body.month,
        entries: body.entries,
      },
      new Date(),
    );
    return this.queryService.listAvailability({
      actorUserId: principal.userId,
      worshipTeamId,
      year: body.year,
      month: body.month,
    }) as Promise<AvailabilityListResponseDto>;
  }

  /** 편성 응답은 항상 예배 기준으로 다시 읽는다. 슬롯 순서·가용성이 한 번에 맞는다. */
  private async reloadByLineup(actorUserId: bigint, lineupId: bigint): Promise<LineupDto> {
    const view = await this.queryService.getByPraise(
      actorUserId,
      await this.praiseIdOf(lineupId),
    );
    return view as LineupDto;
  }

  private async praiseIdOf(lineupId: bigint): Promise<bigint> {
    const lineup = await this.lineupService.praiseIdOf(lineupId);
    return lineup;
  }
}
