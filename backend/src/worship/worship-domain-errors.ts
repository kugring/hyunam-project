import { HttpStatus, Injectable, type OnModuleInit } from '@nestjs/common';

import { DomainErrorRegistry } from '@/common/http';

import {
  AvailabilityForbiddenError,
  AvailabilityInputError,
  AvailabilityNotFoundError,
} from './availability/availability.errors';
import {
  PraiseCommentForbiddenError,
  PraiseCommentInputError,
  PraiseCommentNotFoundError,
} from './comments/praise-comment.errors';
import {
  LineupConflictError,
  LineupForbiddenError,
  LineupInputError,
  LineupNotFoundError,
} from './lineups/lineup.errors';
import {
  PracticeConflictError,
  PracticeForbiddenError,
  PracticeInputError,
  PracticeNotFoundError,
} from './practice/practice.errors';
import {
  PraiseForbiddenError,
  PraiseInputError,
  PraiseNotFoundError,
} from './praises/praise.errors';
import {
  SongConflictError,
  SongForbiddenError,
  SongInputError,
  SongNotFoundError,
} from './songs/song.errors';
import {
  SetListConflictError,
  SetListForbiddenError,
  SetListInputError,
  SetListNotFoundError,
} from './setlists/setlist.errors';
import {
  SessionRoleConflictError,
  SessionRoleForbiddenError,
  SessionRoleInputError,
  SessionRoleNotFoundError,
} from './teams/session-role.errors';

@Injectable()
export class WorshipDomainErrorRegistration implements OnModuleInit {
  constructor(private readonly registry: DomainErrorRegistry) {}

  onModuleInit(): void {
    this.registry.register([
      { error: SessionRoleInputError, status: HttpStatus.BAD_REQUEST },
      { error: SessionRoleForbiddenError, status: HttpStatus.FORBIDDEN },
      { error: SessionRoleNotFoundError, status: HttpStatus.NOT_FOUND },
      { error: SessionRoleConflictError, status: HttpStatus.CONFLICT },
      { error: PraiseInputError, status: HttpStatus.BAD_REQUEST },
      { error: PraiseForbiddenError, status: HttpStatus.FORBIDDEN },
      { error: PraiseNotFoundError, status: HttpStatus.NOT_FOUND },
      { error: SetListInputError, status: HttpStatus.BAD_REQUEST },
      { error: SetListForbiddenError, status: HttpStatus.FORBIDDEN },
      { error: SetListNotFoundError, status: HttpStatus.NOT_FOUND },
      { error: SetListConflictError, status: HttpStatus.CONFLICT },
      { error: LineupInputError, status: HttpStatus.BAD_REQUEST },
      { error: LineupForbiddenError, status: HttpStatus.FORBIDDEN },
      { error: LineupNotFoundError, status: HttpStatus.NOT_FOUND },
      { error: LineupConflictError, status: HttpStatus.CONFLICT },
      { error: AvailabilityInputError, status: HttpStatus.BAD_REQUEST },
      { error: AvailabilityForbiddenError, status: HttpStatus.FORBIDDEN },
      { error: AvailabilityNotFoundError, status: HttpStatus.NOT_FOUND },
      { error: PraiseCommentInputError, status: HttpStatus.BAD_REQUEST },
      { error: PraiseCommentForbiddenError, status: HttpStatus.FORBIDDEN },
      { error: PraiseCommentNotFoundError, status: HttpStatus.NOT_FOUND },
      { error: SongInputError, status: HttpStatus.BAD_REQUEST },
      { error: SongForbiddenError, status: HttpStatus.FORBIDDEN },
      { error: SongNotFoundError, status: HttpStatus.NOT_FOUND },
      { error: SongConflictError, status: HttpStatus.CONFLICT },
      { error: PracticeInputError, status: HttpStatus.BAD_REQUEST },
      { error: PracticeForbiddenError, status: HttpStatus.FORBIDDEN },
      { error: PracticeNotFoundError, status: HttpStatus.NOT_FOUND },
      { error: PracticeConflictError, status: HttpStatus.CONFLICT },
    ]);
  }
}
