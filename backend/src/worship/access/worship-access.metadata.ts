import { SetMetadata } from '@nestjs/common';

export const PRAISE_ACCESS_ROUTE_PARAM = 'hyunam.worship.praiseAccessRouteParam';
export const CHOIR_ACCESS_ROUTE_PARAM = 'hyunam.worship.choirAccessRouteParam';
export const PRACTICE_ROOM_ACCESS_REQUIREMENT = 'hyunam.worship.practiceRoomAccess';

export type PracticeRoomAccessMode = 'room' | 'create' | 'itemVersion';

export interface PracticeRoomAccessRequirement {
  mode: PracticeRoomAccessMode;
  /** `room`·`itemVersion`에서 읽는 route param. 기본 `id`. */
  routeParam: string;
}

/** Praise 조직 ID를 담은 route param 이름. */
export const RequirePraiseAccess = (routeParam = 'id'): MethodDecorator & ClassDecorator =>
  SetMetadata(PRAISE_ACCESS_ROUTE_PARAM, routeParam);

/** Choir 조직 ID를 담은 route param 이름. */
export const RequireChoirAccess = (routeParam = 'id'): MethodDecorator & ClassDecorator =>
  SetMetadata(CHOIR_ACCESS_ROUTE_PARAM, routeParam);

/** 연습방 Guard 모드. create는 본문 콘티 ID로 조직을 유도한다. */
export const RequirePracticeRoomAccess = (
  mode: PracticeRoomAccessMode,
  routeParam = 'id',
): MethodDecorator & ClassDecorator =>
  SetMetadata(PRACTICE_ROOM_ACCESS_REQUIREMENT, {
    mode,
    routeParam,
  } satisfies PracticeRoomAccessRequirement);
