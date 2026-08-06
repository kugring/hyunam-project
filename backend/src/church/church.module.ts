import { Module } from '@nestjs/common';

import { IdentityModule } from '@/identity';

import {
  BulletinService,
  ChurchContentDomainErrorRegistration,
  ChurchMediaService,
  CommunityController,
  CommunityPostQueryService,
  CommunityPostService,
  NoticeQueryService,
  NoticeService,
  NoticesController,
  ResourceFileService,
} from './content';
import { GalleryPhotoService, GalleryService } from './gallery';
import { OrganizationMembershipService, TeamOrganizationService } from './teams';

const CHURCH_SERVICES = [
  OrganizationMembershipService,
  TeamOrganizationService,
  NoticeService,
  NoticeQueryService,
  CommunityPostService,
  CommunityPostQueryService,
  BulletinService,
  ResourceFileService,
  ChurchMediaService,
  GalleryService,
  GalleryPhotoService,
];

@Module({
  imports: [IdentityModule],
  controllers: [NoticesController, CommunityController],
  providers: [...CHURCH_SERVICES, ChurchContentDomainErrorRegistration],
  exports: CHURCH_SERVICES,
})
export class ChurchModule {}
