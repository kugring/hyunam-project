import { Module } from '@nestjs/common';

import {
  BulletinService,
  ChurchMediaService,
  CommunityPostService,
  NoticeService,
  ResourceFileService,
} from './content';
import { GalleryPhotoService, GalleryService } from './gallery';
import { OrganizationMembershipService, TeamOrganizationService } from './teams';

const CHURCH_SERVICES = [
  OrganizationMembershipService,
  TeamOrganizationService,
  NoticeService,
  CommunityPostService,
  BulletinService,
  ResourceFileService,
  ChurchMediaService,
  GalleryService,
  GalleryPhotoService,
];

@Module({
  providers: CHURCH_SERVICES,
  exports: CHURCH_SERVICES,
})
export class ChurchModule {}
