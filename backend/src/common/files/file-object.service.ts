import { Injectable } from '@nestjs/common';
import { FileAccessScope } from '@prisma/client';
import { Readable } from 'node:stream';

import { PrismaService } from '@/common/database';
import { PositionLevelService } from '@/identity/positions/position-level.service';

import {
  FileObjectConflictError,
  FileObjectForbiddenError,
  FileObjectInputError,
  FileObjectNotFoundError,
} from './file-object.errors';
import { FileStorageService } from './file-storage.service';

const DELETE_LEVEL = 90;
const RESTORE_LEVEL = 100;
const MAX_ORIGINAL_NAME = 255;

export interface UploadFileInput {
  actorUserId: bigint;
  body: Readable;
  originalName: string;
  mimeType: string;
  declaredSizeBytes?: number;
  expectedChecksumSha256?: string;
  accessScope?: FileAccessScope;
  minimumAuthorityLevel?: number | null;
}

export interface FileObjectView {
  id: string;
  original_name: string;
  mime_type: string;
  size: string;
  checksum: string;
  access_scope: FileAccessScope;
  minimum_authority_level: number | null;
  uploaded_by_user_id: string;
}

export interface FileObjectBlob {
  id: bigint;
  storageKey: string;
  originalName: string;
  mimeType: string;
  size: bigint;
}

@Injectable()
export class FileObjectService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fileStorageService: FileStorageService,
    private readonly positionLevelService: PositionLevelService,
  ) {}

  async upload(input: UploadFileInput): Promise<FileObjectView> {
    await this.requireActiveUser(input.actorUserId);
    const originalName = normalizeOriginalName(input.originalName);
    const accessScope = input.accessScope ?? FileAccessScope.PUBLIC;
    const minimumAuthorityLevel = normalizeMinimumLevel(
      accessScope,
      input.minimumAuthorityLevel,
    );

    const stored = await this.fileStorageService.store({
      body: input.body,
      mimeType: input.mimeType,
      declaredSizeBytes: input.declaredSizeBytes,
      expectedChecksumSha256: input.expectedChecksumSha256,
    });

    const created = await this.prisma.fileObject.create({
      data: {
        storage_key: stored.storageKey,
        original_name: originalName,
        mime_type: stored.mimeType,
        size: stored.sizeBytes,
        checksum: stored.checksumSha256,
        access_scope: accessScope,
        minimum_authority_level: minimumAuthorityLevel,
        uploaded_by_user_id: input.actorUserId,
      },
      select: fileSelect,
    });
    return toView(created);
  }

  async getMetadata(fileId: bigint): Promise<FileObjectView> {
    const file = await this.prisma.fileObject.findFirst({
      where: { id: fileId, deleted_at: null },
      select: fileSelect,
    });
    if (file === null) throw new FileObjectNotFoundError('활성 파일을 찾을 수 없습니다.');
    return toView(file);
  }

  async getActiveBlob(fileId: bigint): Promise<FileObjectBlob> {
    const file = await this.prisma.fileObject.findFirst({
      where: { id: fileId, deleted_at: null },
      select: {
        id: true,
        storage_key: true,
        original_name: true,
        mime_type: true,
        size: true,
      },
    });
    if (file === null) throw new FileObjectNotFoundError('활성 파일을 찾을 수 없습니다.');
    return {
      id: file.id,
      storageKey: file.storage_key,
      originalName: file.original_name,
      mimeType: file.mime_type,
      size: file.size,
    };
  }

  async softDelete(actorUserId: bigint, fileId: bigint, now = new Date()): Promise<void> {
    const file = await this.prisma.fileObject.findFirst({
      where: { id: fileId, deleted_at: null },
      select: { id: true, uploaded_by_user_id: true },
    });
    if (file === null) throw new FileObjectNotFoundError('활성 파일을 찾을 수 없습니다.');

    if (file.uploaded_by_user_id !== actorUserId) {
      await this.positionLevelService.requireLevel(actorUserId, DELETE_LEVEL);
    }

    const updated = await this.prisma.fileObject.updateMany({
      where: { id: fileId, deleted_at: null },
      data: { deleted_at: now },
    });
    if (updated.count !== 1) {
      throw new FileObjectConflictError('파일이 이미 삭제됐습니다.');
    }
  }

  async restore(actorUserId: bigint, fileId: bigint): Promise<FileObjectView> {
    await this.positionLevelService.requireLevel(actorUserId, RESTORE_LEVEL);
    const file = await this.prisma.fileObject.findFirst({
      where: { id: fileId, deleted_at: { not: null } },
      select: fileSelect,
    });
    if (file === null) {
      throw new FileObjectNotFoundError('복원할 삭제 파일을 찾을 수 없습니다.');
    }

    const updated = await this.prisma.fileObject.update({
      where: { id: fileId },
      data: { deleted_at: null },
      select: fileSelect,
    });
    return toView(updated);
  }

  private async requireActiveUser(userId: bigint): Promise<void> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deleted_at: null },
      select: { id: true },
    });
    if (user === null) {
      throw new FileObjectForbiddenError('활성 사용자가 필요합니다.');
    }
  }
}

const fileSelect = {
  id: true,
  original_name: true,
  mime_type: true,
  size: true,
  checksum: true,
  access_scope: true,
  minimum_authority_level: true,
  uploaded_by_user_id: true,
} as const;

function toView(row: {
  id: bigint;
  original_name: string;
  mime_type: string;
  size: bigint;
  checksum: string;
  access_scope: FileAccessScope;
  minimum_authority_level: number | null;
  uploaded_by_user_id: bigint;
}): FileObjectView {
  return {
    id: row.id.toString(),
    original_name: row.original_name,
    mime_type: row.mime_type,
    size: row.size.toString(),
    checksum: row.checksum,
    access_scope: row.access_scope,
    minimum_authority_level: row.minimum_authority_level,
    uploaded_by_user_id: row.uploaded_by_user_id.toString(),
  };
}

function normalizeOriginalName(raw: string): string {
  const name = raw.trim().replace(/[/\\]/g, '_');
  if (name.length === 0 || Array.from(name).length > MAX_ORIGINAL_NAME) {
    throw new FileObjectInputError('원본 파일 이름은 1~255자여야 합니다.');
  }
  return name;
}

function normalizeMinimumLevel(
  scope: FileAccessScope,
  level: number | null | undefined,
): number | null {
  if (scope === FileAccessScope.POSITION_LEVEL) {
    if (level === undefined || level === null) {
      throw new FileObjectInputError('POSITION_LEVEL에는 minimum_authority_level이 필요합니다.');
    }
    if (!Number.isInteger(level) || level < 1 || level > 100) {
      throw new FileObjectInputError('minimum_authority_level은 1~100 정수여야 합니다.');
    }
    return level;
  }
  if (level !== undefined && level !== null) {
    throw new FileObjectInputError(
      'minimum_authority_level은 POSITION_LEVEL에서만 설정할 수 있습니다.',
    );
  }
  return null;
}
