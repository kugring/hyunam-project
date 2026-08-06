import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { resolve } from 'node:path';

import type { AppEnvironment } from '@/common/config';
import { IdentityModule } from '@/identity';

import { FileAccessGuard } from './file-access.guard';
import { FILE_UPLOAD_POLICY, FileUploadPolicy, parseAllowedMimeTypes } from './file-upload.policy';
import { FileStorageService } from './file-storage.service';
import { LocalFileStorageAdapter } from './local-file-storage.adapter';
import { STORAGE_ADAPTER } from './storage-adapter';

@Module({
  imports: [IdentityModule],
  providers: [
    {
      provide: STORAGE_ADAPTER,
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppEnvironment, true>) =>
        new LocalFileStorageAdapter({
          rootDirectory:
            config.get('FILE_STORAGE_LOCAL_ROOT', { infer: true }) ??
            resolve(process.cwd(), '.test-storage'),
        }),
    },
    {
      provide: FILE_UPLOAD_POLICY,
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppEnvironment, true>) =>
        new FileUploadPolicy(
          config.get('FILE_MAX_BYTES', { infer: true }),
          parseAllowedMimeTypes(config.get('FILE_ALLOWED_MIME_TYPES', { infer: true })),
        ),
    },
    FileStorageService,
    FileAccessGuard,
  ],
  exports: [STORAGE_ADAPTER, FILE_UPLOAD_POLICY, FileStorageService, FileAccessGuard],
})
export class FilesModule {}
