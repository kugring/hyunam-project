import { Module } from '@nestjs/common';

import { IdentityModule } from '@/identity';

import {
  BulletinQueryService,
  BulletinService,
  BulletinsController,
  ChurchContentDomainErrorRegistration,
  ChurchMediaController,
  ChurchMediaQueryService,
  ChurchMediaService,
  CommunityController,
  CommunityPostQueryService,
  CommunityPostService,
  NoticeQueryService,
  NoticeService,
  NoticesController,
  ResourceFileQueryService,
  ResourceFileService,
  ResourcesController,
} from './content';
import {
  GalleriesController,
  GalleryPhotoService,
  GalleryQueryService,
  GalleryService,
} from './gallery';
import { OrganizationMembershipService, TeamOrganizationService } from './teams';

const CHURCH_SERVICES = [
  OrganizationMembershipService,
  TeamOrganizationService,
  NoticeService,
  NoticeQueryService,
  CommunityPostService,
  CommunityPostQueryService,
  BulletinService,
  BulletinQueryService,
  ResourceFileService,
  ResourceFileQueryService,
  ChurchMediaService,
  ChurchMediaQueryService,
  GalleryService,
  GalleryQueryService,
  GalleryPhotoService,
];

@Module({
  imports: [IdentityModule],
  controllers: [
    NoticesController,
    CommunityController,
    BulletinsController,
    ChurchMediaController,
    ResourcesController,
    GalleriesController,
  ],
  providers: [...CHURCH_SERVICES, ChurchContentDomainErrorRegistration],
  exports: CHURCH_SERVICES,
})
export class ChurchModule {}
