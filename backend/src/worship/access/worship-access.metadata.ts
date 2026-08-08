import { SetMetadata } from '@nestjs/common';

export const WORSHIP_TEAM_ACCESS_ROUTE_PARAM = 'hyunam.worship.teamAccessRouteParam';
export const WORSHIP_LEADER_ROUTE_PARAM = 'hyunam.worship.leaderRouteParam';
export const PRACTICE_ROOM_ACCESS_REQUIREMENT = 'hyunam.worship.practiceRoomAccess';

/**
 * 인도자 판정의 기준이 되는 route param의 뜻.
 *
 * 콘티·편성은 팀 ID를 URL에 들고 있지 않아 각자 부모를 타고 올라가야 한다.
 * 어디서 올라가는지를 Guard가 알아야 하므로 종류를 함께 받는다.
 */
export type WorshipLeaderSubject = 'team' | 'praise' | 'setList' | 'lineup' | 'cue';

export interface WorshipLeaderRequirement {
  subject: WorshipLeaderSubject;
  routeParam: string;
}

export type PracticeRoomAccessMode = 'room' | 'create' | 'itemVersion';

export interface PracticeRoomAccessRequirement {
  mode: PracticeRoomAccessMode;
  /** `room`·`itemVersion`에서 읽는 route param. 기본 `id`. */
  routeParam: string;
}

/** WorshipTeam ID를 담은 route param 이름. 열람 판정용. */
export const RequireWorshipTeamAccess = (routeParam = 'id'): MethodDecorator & ClassDecorator =>
  SetMetadata(WORSHIP_TEAM_ACCESS_ROUTE_PARAM, routeParam);

/** 인도자 쓰기 판정. subject가 팀까지 올라가는 경로를 정한다. */
export const RequireWorshipLeader = (
  subject: WorshipLeaderSubject,
  routeParam = 'id',
): MethodDecorator & ClassDecorator =>
  SetMetadata(WORSHIP_LEADER_ROUTE_PARAM, {
    subject,
    routeParam,
  } satisfies WorshipLeaderRequirement);

/** 연습방 Guard 모드. create는 본문 `set_list_id`로 팀을 유도한다. */
export const RequirePracticeRoomAccess = (
  mode: PracticeRoomAccessMode,
  routeParam = 'id',
): MethodDecorator & ClassDecorator =>
  SetMetadata(PRACTICE_ROOM_ACCESS_REQUIREMENT, {
    mode,
    routeParam,
  } satisfies PracticeRoomAccessRequirement);
