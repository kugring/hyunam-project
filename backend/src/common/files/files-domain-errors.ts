import { HttpStatus, Injectable, type OnModuleInit } from '@nestjs/common';

import { DomainErrorRegistry } from '@/common/http';

import {
  FileObjectConflictError,
  FileObjectForbiddenError,
  FileObjectInputError,
  FileObjectNotFoundError,
} from './file-object.errors';
import {
  FileDeclaredSizeInvalidError,
  FileMimeTypeNotAllowedError,
  StorageChecksumInvalidError,
  StorageChecksumMismatchError,
  StorageObjectNotFoundError,
  StoragePathEscapeError,
  StorageSizeLimitExceededError,
} from './storage.errors';

@Injectable()
export class FilesDomainErrorRegistration implements OnModuleInit {
  constructor(private readonly registry: DomainErrorRegistry) {}

  onModuleInit(): void {
    this.registry.register([
      { error: FileObjectInputError, status: HttpStatus.BAD_REQUEST },
      { error: FileObjectForbiddenError, status: HttpStatus.FORBIDDEN },
      { error: FileObjectNotFoundError, status: HttpStatus.NOT_FOUND },
      { error: FileObjectConflictError, status: HttpStatus.CONFLICT },
      { error: FileMimeTypeNotAllowedError, status: HttpStatus.BAD_REQUEST },
      { error: FileDeclaredSizeInvalidError, status: HttpStatus.BAD_REQUEST },
      { error: StorageChecksumInvalidError, status: HttpStatus.BAD_REQUEST },
      { error: StorageChecksumMismatchError, status: HttpStatus.BAD_REQUEST },
      { error: StorageSizeLimitExceededError, status: HttpStatus.PAYLOAD_TOO_LARGE },
      { error: StorageObjectNotFoundError, status: HttpStatus.NOT_FOUND },
      { error: StoragePathEscapeError, status: HttpStatus.BAD_REQUEST },
    ]);
  }
}
