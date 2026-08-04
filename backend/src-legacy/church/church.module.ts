import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { FilesModule } from '../files/files.module';
import { WorshipMaterialsController } from './worship-materials/worship-materials.controller';
import { WorshipMaterialsService } from './worship-materials/worship-materials.service';
import { NoticesController } from './notices/notices.controller';
import { NoticesService } from './notices/notices.service';
import { TeamsController } from './teams/teams.controller';
import { TeamsService } from './teams/teams.service';
import { SongsController } from './songs/songs.controller';
import { SongsService } from './songs/songs.service';
import { PraiseSetlistsController } from './praise-setlists/praise-setlists.controller';
import { PraiseSetlistsService } from './praise-setlists/praise-setlists.service';
import { DepartmentsController } from './departments/departments.controller';
import { DepartmentsService } from './departments/departments.service';
import { ChurchFilesController } from './church-files/church-files.controller';

/**
 * 교회 영역 통합 모듈 — 예배자료·공지·찬양팀·곡·콘티·부서·파일.
 * AuthModule(가드), FilesModule(FileObject 공유)을 import.
 */
@Module({
  imports: [AuthModule, FilesModule],
  controllers: [
    WorshipMaterialsController,
    NoticesController,
    TeamsController,
    SongsController,
    PraiseSetlistsController,
    DepartmentsController,
    ChurchFilesController,
  ],
  providers: [
    WorshipMaterialsService,
    NoticesService,
    TeamsService,
    SongsService,
    PraiseSetlistsService,
    DepartmentsService,
  ],
})
export class ChurchModule {}
