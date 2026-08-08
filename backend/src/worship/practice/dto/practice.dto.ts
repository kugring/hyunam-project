import { ApiProperty } from '@nestjs/swagger';
import { PracticeRoomStatus } from '@prisma/client';

import { ApiIdProperty, IsIdString } from '@/common/http';

export class PracticeRoomIdParamDto {
  @ApiIdProperty()
  @IsIdString()
  id!: string;
}

export class OpenPracticeRoomBodyDto {
  @ApiIdProperty({ description: '연습할 콘티. 이 값으로 팀과 권한을 유도한다' })
  @IsIdString()
  set_list_id!: string;
}

export class PracticeRoomItemDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  cue_id!: string;

  @ApiProperty({ nullable: true, type: String })
  current_version_id!: string | null;

  @ApiProperty()
  title_snapshot!: string;

  @ApiProperty({ nullable: true, type: String })
  artist_snapshot!: string | null;

  @ApiProperty()
  sort_order!: number;

  @ApiProperty({ nullable: true, type: String })
  performance_key!: string | null;

  @ApiProperty({ nullable: true, type: String })
  item_note!: string | null;

  @ApiProperty({ nullable: true, type: String, description: '악보 바이트는 /files/:id/download' })
  source_file_id!: string | null;
}

export class PracticeRoomDto {
  @ApiIdProperty()
  id!: string;

  @ApiIdProperty()
  set_list_id!: string;

  @ApiProperty({ enum: PracticeRoomStatus })
  status!: PracticeRoomStatus;

  @ApiProperty({ description: 'ISO 8601' })
  opened_at!: string;

  @ApiProperty({ nullable: true, type: String })
  closed_at!: string | null;

  @ApiProperty({ type: [PracticeRoomItemDto] })
  items!: PracticeRoomItemDto[];
}
