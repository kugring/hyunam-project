import { PermissionScopeType, PracticeRoomStatus, type Prisma } from '@prisma/client';

import {
  WorshipForbiddenError,
  WorshipNotFoundError,
  requireOrganizationManageGrant,
  type WorshipScopeType,
} from '../shared';
import { PracticeInvariantError } from './practice.errors';

export interface PracticeRoomOwner {
  roomId: bigint;
  teamId: bigint;
  status: PracticeRoomStatus;
  scopeType: WorshipScopeType;
  organizationId: bigint;
}

/**
 * 연습방에서 원본 콘티가 속한 조직을 유도한다.
 *
 * 방은 `team_id`를 갖지만 권한 scope는 `PRAISE | CHOIR`라 조직 ID가 따로 필요하다.
 * P3-23이 두 콘티 중 정확히 하나만 연결되도록 만들었으므로 여기서 다시 XOR을 확인한다.
 */
export async function loadPracticeRoomOwner(
  transaction: Prisma.TransactionClient,
  roomId: bigint,
): Promise<PracticeRoomOwner> {
  const room = await transaction.practiceRoom.findFirst({
    where: { id: roomId, deleted_at: null },
    select: {
      id: true,
      team_id: true,
      status: true,
      praiseSetlist: { select: { praise: { select: { id: true } } } },
      choirSetlist: { select: { choir: { select: { id: true } } } },
    },
  });
  if (room === null) {
    throw new WorshipNotFoundError('활성 연습방을 찾을 수 없습니다.');
  }

  const praiseId = room.praiseSetlist?.praise.id ?? null;
  const choirId = room.choirSetlist?.choir.id ?? null;
  if ((praiseId === null) === (choirId === null)) {
    throw new PracticeInvariantError('연습방 원본 콘티가 정확히 하나가 아닙니다.');
  }

  return {
    roomId: room.id,
    teamId: room.team_id,
    status: room.status,
    scopeType:
      praiseId === null
        ? (PermissionScopeType.CHOIR as WorshipScopeType)
        : (PermissionScopeType.PRAISE as WorshipScopeType),
    organizationId: (praiseId ?? choirId) as bigint,
  };
}

export async function requirePracticeRoomManageGrant(
  transaction: Prisma.TransactionClient,
  actorUserId: bigint,
  roomId: bigint,
): Promise<PracticeRoomOwner> {
  const owner = await loadPracticeRoomOwner(transaction, roomId);
  await requireOrganizationManageGrant(
    transaction,
    actorUserId,
    owner.scopeType,
    owner.organizationId,
  );
  return owner;
}

/** 종료된 방에 버전이 더 붙으면 종료 시 만든 FINAL이 최신이 아니게 된다. */
export function requireOpenPracticeRoom(owner: PracticeRoomOwner): void {
  if (owner.status !== PracticeRoomStatus.OPEN) {
    throw new PracticeInvariantError(`${owner.status} 연습방은 수정할 수 없습니다.`);
  }
}

/**
 * 연습방 참가자 판정.
 *
 * 2026-08-05 결정: 해당 조직의 활성 구성원이면 참가하고 주석을 남길 수 있다.
 * 관리자는 구성원 명단에 없어도 참가자로 본다. 조직을 관리하는 사람이
 * 자기 팀 연습방에 못 들어가는 것이 더 이상하다.
 */
export async function requirePracticeRoomParticipant(
  transaction: Prisma.TransactionClient,
  actorUserId: bigint,
  roomId: bigint,
): Promise<PracticeRoomOwner> {
  const owner = await loadPracticeRoomOwner(transaction, roomId);
  if (await isActiveOrganizationMember(transaction, actorUserId, owner)) return owner;

  // 구성원이 아니면 관리 권한으로 통과할 수 있다.
  await requireOrganizationManageGrant(
    transaction,
    actorUserId,
    owner.scopeType,
    owner.organizationId,
  );
  return owner;
}

async function isActiveOrganizationMember(
  transaction: Prisma.TransactionClient,
  actorUserId: bigint,
  owner: PracticeRoomOwner,
): Promise<boolean> {
  const actor = await transaction.user.findFirst({
    where: { id: actorUserId, deleted_at: null },
    select: { id: true },
  });
  if (actor === null) {
    throw new WorshipForbiddenError('활성 User가 필요합니다.');
  }

  const membership =
    owner.scopeType === PermissionScopeType.PRAISE
      ? await transaction.praiseMember.findFirst({
          where: { praise_id: owner.organizationId, user_id: actorUserId, deleted_at: null },
          select: { id: true },
        })
      : await transaction.choirMember.findFirst({
          where: { choir_id: owner.organizationId, user_id: actorUserId, deleted_at: null },
          select: { id: true },
        });
  return membership !== null;
}
