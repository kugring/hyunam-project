import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { ACCESS_TOKEN_SECURITY_SCHEME, parseIdString } from '@/common/http';
import {
  CurrentPrincipal,
  JwtAuthGuard,
  type AuthPrincipal,
} from '@/identity/auth';

import { CafeKeeperGuard } from '../accounts';
import { CatalogQueryService } from './catalog-query.service';
import {
  CreateOptionGroupBodyDto,
  DeleteCatalogResponseDto,
  OptionGroupDto,
  OptionGroupIdParamDto,
  OptionGroupListResponseDto,
  PatchOptionGroupBodyDto,
} from './dto/catalog.dto';
import { MenuCatalogLifecycleService } from './menu-catalog-lifecycle.service';

@ApiTags('jraum-option-groups')
@Controller('jraum/option-groups')
export class OptionGroupsController {
  constructor(
    private readonly catalogQueryService: CatalogQueryService,
    private readonly catalogLifecycleService: MenuCatalogLifecycleService,
  ) {}

  @Get()
  @ApiOperation({ summary: '옵션 그룹·항목' })
  @ApiOkResponse({ type: OptionGroupListResponseDto })
  async list(): Promise<OptionGroupListResponseDto> {
    return { items: await this.catalogQueryService.listOptionGroups() };
  }

  @Post()
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '옵션 그룹 생성' })
  @ApiOkResponse({ type: OptionGroupDto })
  async create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreateOptionGroupBodyDto,
  ): Promise<OptionGroupDto> {
    const id = await this.catalogLifecycleService.createOptionGroup({
      actorUserId: principal.userId,
      name: body.name,
      required: body.required,
      minSelect: body.min_select,
      maxSelect: body.max_select,
    });
    return this.catalogQueryService.getOptionGroup(id);
  }

  @Patch(':id')
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '옵션 규칙 수정' })
  @ApiOkResponse({ type: OptionGroupDto })
  async patch(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: OptionGroupIdParamDto,
    @Body() body: PatchOptionGroupBodyDto,
  ): Promise<OptionGroupDto> {
    const optionGroupId = parseIdString(params.id, 'id');
    await this.catalogLifecycleService.updateOptionGroup({
      actorUserId: principal.userId,
      optionGroupId,
      name: body.name,
      required: body.required,
      minSelect: body.min_select,
      maxSelect: body.max_select,
    });
    return this.catalogQueryService.getOptionGroup(optionGroupId);
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '옵션 그룹 삭제' })
  @ApiOkResponse({ type: DeleteCatalogResponseDto })
  async remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: OptionGroupIdParamDto,
  ): Promise<DeleteCatalogResponseDto> {
    await this.catalogLifecycleService.delete({
      actorUserId: principal.userId,
      entityType: 'OPTION_GROUP',
      entityId: parseIdString(params.id, 'id'),
    });
    return { deleted: true };
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY_SCHEME)
  @UseGuards(JwtAuthGuard, CafeKeeperGuard)
  @ApiOperation({ summary: '옵션 그룹 복원' })
  @ApiOkResponse({ type: OptionGroupDto })
  async restore(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param() params: OptionGroupIdParamDto,
  ): Promise<OptionGroupDto> {
    const optionGroupId = parseIdString(params.id, 'id');
    await this.catalogLifecycleService.restore({
      actorUserId: principal.userId,
      entityType: 'OPTION_GROUP',
      entityId: optionGroupId,
    });
    return this.catalogQueryService.getOptionGroup(optionGroupId);
  }
}
