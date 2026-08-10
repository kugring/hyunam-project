import { apiRequest } from '@/lib/api/client';
import { getApiConfig } from '@/lib/api/config';
import type { ApiSuccess } from '@/lib/api/envelope';
import { fixtureOk } from '@/lib/api/fixtures';
import {
  COMMUNITY_POSTS,
  GALLERIES,
  NOTICE_POSTS,
  MEDIA_ITEMS,
  RESOURCES,
  type ChurchMedia,
  type CommunityPost,
  type Notice,
  type ResourceFile,
} from '@/features/church/content-fixtures';
import {
  MANAGE_BULLETIN_FIXTURES,
  MANAGE_DEPARTMENTS,
  MANAGE_GRANTS,
  MANAGE_OTHERS,
  MANAGE_POSITIONS,
  MANAGE_USERS,
  type ManageOrgRow,
} from '@/features/church/manage-fixtures';

/**
 * 교회 관리 쓰기.
 *
 * 조회는 화면마다 fixture를 직접 들고 있고 여기서는 **쓰기만** 다룬다 — P7에서 화면의
 * "연결합니다" 버튼을 실제 동작으로 바꾸는 것이 목적이다.
 *
 * 삭제는 전부 소프트 삭제(`deleted_at`)다. 지운 게 아니라 목록에서 빠지는 것이고
 * 복원 라우트가 함께 있다. 그래서 화면 문구도 '삭제'가 아니라 '보관'을 쓴다.
 */

type Ok<T> = Promise<ApiSuccess<T>>;

function write<T>(path: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown): Ok<T> {
  const config = getApiConfig();
  if (!config.live) {
    // fixture 모드에는 저장할 서버가 없다. 성공한 척하지 않는다.
    throw new Error('실 서버에 연결했을 때만 저장됩니다.');
  }
  return apiRequest<T>({ path, method, body, config });
}

export interface ChurchPosition {
  id: string;
  code: string;
  name: string;
  authority_level: number;
  display_order: number;
}

/**
 * 직책 목록. OpenAPI `GET /church/positions`
 *
 * 쓰기만 실 API로 바꾸면 만들고 나서 목록이 그대로여서 "저장이 안 됐나" 싶어진다.
 * 읽기까지 같이 옮겨야 화면 하나가 앞뒤로 맞는다.
 */
export async function listPositions(options?: {
  signal?: AbortSignal;
}): Promise<ApiSuccess<{ items: ChurchPosition[] }>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk({ items: MANAGE_POSITIONS }, 'fixture-positions');
  }
  return apiRequest<{ items: ChurchPosition[] }>({
    path: '/church/positions',
    signal: options?.signal,
    config,
  });
}

export interface ChurchPositionInput {
  code: string;
  name: string;
  authority_level: number;
  display_order: number;
}

export function createPosition(body: ChurchPositionInput): Ok<{ id: string }> {
  return write('/church/positions', 'POST', body);
}

export function archivePosition(id: string): Ok<{ deleted: boolean }> {
  return write(`/church/positions/${id}`, 'DELETE');
}

export interface PermissionGrantInput {
  grantee_user_id: string;
  permission_code: string;
  scope_type: 'GLOBAL' | 'TEAM' | 'WORSHIP' | 'DEPARTMENT' | 'OTHER' | 'RESOURCE';
  scope_id?: string | null;
  can_delegate?: boolean;
  reason?: string | null;
}

/** 위임 부여. 부여자와 수신자는 다를 수밖에 없다(DB CHECK가 막는다). */
export function grantPermission(body: PermissionGrantInput): Ok<{ id: string }> {
  return write('/church/permission-grants', 'POST', body);
}

export function revokePermission(id: string): Ok<{ deleted: boolean }> {
  return write(`/church/permission-grants/${id}/revoke`, 'POST');
}

/**
 * 사용자. `UserSummaryDto`와 같은 모양이다.
 *
 * 위임 화면도 이걸 쓴다 — 위임 API는 이름이 아니라 `user_id`를 주고받아서, 표에 ID를
 * 적어 두면 누구에게 무슨 권한을 줬는지 사람이 읽을 수 없다.
 */
export interface UserSummary {
  id: string;
  name: string;
  nickname: string | null;
  email: string | null;
  phone: string | null;
  /** 보관 시각. `null`이면 활성이다. */
  deleted_at: string | null;
  position: { id: string; code: string; name: string; authority_level: number };
}

/** 목록 범위. 보관 탭이 성립하려면 서버가 보관된 사용자를 줄 수 있어야 한다. */
export type UserScope = 'ACTIVE' | 'DELETED' | 'ALL';

export async function listUsers(
  scope: UserScope = 'ACTIVE',
  signal?: AbortSignal,
): Promise<UserSummary[]> {
  const config = getApiConfig();
  if (!config.live) {
    return MANAGE_USERS.filter((user) => {
      if (scope === 'ALL') return true;
      return scope === 'DELETED' ? user.deleted_at !== null : user.deleted_at === null;
    });
  }
  const response = await apiRequest<{ items: UserSummary[] }>({
    path: `/users?scope=${scope}`,
    signal,
    config,
  });
  return response.data.items;
}

export interface UserMembership {
  kind: 'worship' | 'department' | 'other';
  organization_id: string;
  organization_name: string;
  member_id: string;
  role_or_part: string | null;
  is_leader: boolean;
}

/**
 * 사용자 소속.
 *
 * 목록에는 넣지 않는다 — 사용자마다 부르면 N+1이다. 상세에서만 쓴다.
 * fixture 모드에서는 소속을 알 방법이 없어 빈 목록이다.
 */
export async function listUserMemberships(
  userId: string,
  signal?: AbortSignal,
): Promise<UserMembership[]> {
  const config = getApiConfig();
  if (!config.live) return [];
  const response = await apiRequest<{ items: UserMembership[] }>({
    path: `/users/${userId}/memberships`,
    signal,
    config,
  });
  return response.data.items;
}

export function archiveUser(id: string): Ok<{ deleted: boolean }> {
  return write(`/users/${id}`, 'DELETE');
}

export function restoreUser(id: string): Ok<{ id: string }> {
  return write(`/users/${id}/restore`, 'POST');
}

export interface NoticeInput {
  title: string;
  content: string;
  is_pinned?: boolean;
}

export function createNotice(body: NoticeInput): Ok<{ id: string }> {
  return write('/church/notices', 'POST', body);
}

export function archiveNotice(id: string): Ok<{ deleted: boolean }> {
  return write(`/church/notices/${id}`, 'DELETE');
}

/**
 * 콘텐츠 목록 조회.
 *
 * 관리 화면 6종이 각각 다른 필드를 쓰므로 공통 행 타입으로 뭉개지 않는다 — 화면이
 * 자기 열을 정하고 여기서는 서버가 주는 그대로 넘긴다. fixture가 지어낸 `updated_at`·
 * `status_label` 같은 열이 여기서 걸러진다.
 */
/*
 * 공지·자유게시판 타입은 `content-fixtures`가 갖고 있다. 여기서 다시 선언하면 정의가
 * 둘이 되고, 서버 응답에 필드가 늘 때 한쪽만 고쳐진다.
 */
export type { ChurchMedia, CommunityPost, Notice, ResourceFile };



export interface Bulletin {
  id: string;
  title: string;
  service_date: string;
  file_id: string | null;
}

async function listOf<T>(path: string, fallback: T[], signal?: AbortSignal): Promise<T[]> {
  const config = getApiConfig();
  if (!config.live) return fallback;
  const response = await apiRequest<{ items: T[] }>({ path, signal, config });
  return response.data.items;
}

export function listNotices(signal?: AbortSignal): Promise<Notice[]> {
  return listOf('/church/notices', NOTICE_POSTS, signal);
}

/**
 * 공지 단건.
 *
 * 목록에서 찾아 쓰지 않는다 — 목록은 커서 페이지라 오래된 공지는 첫 페이지에 없고,
 * 그러면 "없는 공지입니다"가 뜬다. 앞뒤 글 이동은 목록으로 하되 본문은 여기서 받는다.
 */
export async function getNotice(id: string, signal?: AbortSignal): Promise<Notice> {
  const config = getApiConfig();
  if (!config.live) {
    const found = NOTICE_POSTS.find((item) => item.id === id);
    if (found === undefined) throw new Error('공지를 찾을 수 없습니다.');
    return found;
  }
  const response = await apiRequest<Notice>({ path: `/church/notices/${id}`, signal, config });
  return response.data;
}

export function listCommunityPosts(signal?: AbortSignal): Promise<CommunityPost[]> {
  return listOf('/church/community', COMMUNITY_POSTS, signal);
}

/** 글 1건. 공지와 같은 이유로 목록에서 찾지 않는다 — 커서 첫 페이지 밖의 글도 열려야 한다. */
export async function getCommunityPost(
  id: string,
  signal?: AbortSignal,
): Promise<CommunityPost> {
  const config = getApiConfig();
  if (!config.live) {
    const found = COMMUNITY_POSTS.find((item) => item.id === id);
    if (found === undefined) throw new Error('게시글을 찾을 수 없습니다.');
    return found;
  }
  const response = await apiRequest<CommunityPost>({
    path: `/church/community/${id}`,
    signal,
    config,
  });
  return response.data;
}

export function listMedia(signal?: AbortSignal): Promise<ChurchMedia[]> {
  return listOf('/church/media', MEDIA_ITEMS, signal);
}

export function listBulletins(signal?: AbortSignal): Promise<Bulletin[]> {
  return listOf('/church/bulletins', MANAGE_BULLETIN_FIXTURES, signal);
}

export function archiveMedia(id: string): Ok<{ deleted: boolean }> {
  return write(`/church/media/${id}`, 'DELETE');
}

/**
 * 자료실·갤러리는 조회만 있다. 관리 화면에서 목록은 볼 수 있고 등록은 못 한다 —
 * 라우트가 생기는 스텝에서 등록 함수를 여기에 함께 붙인다.
 */
export type ResourceRow = ResourceFile;

export interface GalleryRow {
  id: string;
  title: string;
  description: string | null;
  event_start_date: string | null;
  event_end_date: string | null;
  photo_count: number;
}

export function listResourceFiles(signal?: AbortSignal): Promise<ResourceFile[]> {
  return listOf('/church/resources', RESOURCES, signal);
}

export function listGalleryAlbums(signal?: AbortSignal): Promise<GalleryRow[]> {
  return listOf('/church/galleries', GALLERIES, signal);
}

export function archiveCommunityPost(id: string): Ok<{ deleted: boolean }> {
  return write(`/church/community/${id}`, 'DELETE');
}

/**
 * 자유게시판 글쓰기·수정.
 *
 * 이건 관리 화면이 아니라 **성도가 직접 쓰는 글**이다. 그래서 실패 문구도 관리 화면과
 * 달라야 한다 — "저장됩니다"보다 "글이 등록되지 않았습니다"가 무슨 일이 있었는지 말한다.
 */
export function createCommunityPost(body: { title: string; content: string }): Ok<{ id: string }> {
  return write('/church/community', 'POST', body);
}

export function updateCommunityPost(
  id: string,
  body: { title?: string; content?: string },
): Ok<{ id: string }> {
  return write(`/church/community/${id}`, 'PATCH', body);
}

export interface DepartmentInput {
  name: string;
  category: 'AGENCY' | 'CHURCH_SCHOOL' | 'MISSION' | 'OTHER';
  description?: string | null;
  sort_order: number;
}

export function createDepartment(body: DepartmentInput): Ok<{ id: string }> {
  return write('/church/departments', 'POST', body);
}

export function createOther(body: { name: string; description?: string | null }): Ok<{ id: string }> {
  return write('/church/others', 'POST', body);
}

/**
 * 부서·기타 조직 목록.
 *
 * 둘은 다른 테이블이지만 관리 화면에서는 같은 표다. 화면이 두 응답을 각각 알 필요가
 * 없도록 여기서 한 모양(`OrgRow`)으로 맞춘다 — `Other`에는 category가 없어 화면 표시용
 * `OTHER_ORG`를 붙인다.
 *
 * `member_count`는 **어느 응답에도 없다.** 세려면 조직마다 구성원 목록을 따로 불러야
 * 해서(N+1) 넣지 않았다. 표에서 구성원 수 열을 뺀 이유다.
 */
export type OrgRow = ManageOrgRow;
type OrgCategory = OrgRow['category'];

async function listOrgs(
  path: '/church/departments' | '/church/others',
  fallback: OrgRow[],
  signal?: AbortSignal,
): Promise<OrgRow[]> {
  const config = getApiConfig();
  if (!config.live) return fallback;
  const response = await apiRequest<{
    items: Array<{ id: string; name: string; category?: string; description: string | null }>;
  }>({ path, signal, config });
  return response.data.items.map((item) => ({
    id: item.id,
    name: item.name,
    category: (item.category as OrgCategory | undefined) ?? 'OTHER_ORG',
    description: item.description,
  }));
}

export function listDepartments(signal?: AbortSignal): Promise<OrgRow[]> {
  return listOrgs('/church/departments', MANAGE_DEPARTMENTS, signal);
}

export function listOthers(signal?: AbortSignal): Promise<OrgRow[]> {
  return listOrgs('/church/others', MANAGE_OTHERS, signal);
}

export interface PermissionGrant {
  id: string;
  grantee_user_id: string;
  permission_code: string;
  scope_type: PermissionGrantInput['scope_type'];
  scope_id: string | null;
  can_delegate: boolean;
  grant_source: string;
  granted_by_user_id: string | null;
  reason: string | null;
}

export async function listPermissionGrants(signal?: AbortSignal): Promise<PermissionGrant[]> {
  const config = getApiConfig();
  if (!config.live) return MANAGE_GRANTS;
  const response = await apiRequest<{ items: PermissionGrant[] }>({
    path: '/church/permission-grants',
    signal,
    config,
  });
  return response.data.items;
}

export interface ChurchMediaInput {
  media_type: 'SERMON' | 'SPECIAL_EVENT';
  title: string;
  service_date: string;
  source_type: 'YOUTUBE_LINK' | 'FILE';
  external_url?: string | null;
  file_id?: string | null;
  /* 설교자는 둘 중 하나만 채운다. 둘 다 보내면 서버가 거절한다. */
  preacher_user_id?: string | null;
  preacher_name?: string | null;
  description?: string | null;
}

export function createMedia(body: ChurchMediaInput): Ok<{ id: string }> {
  return write('/church/media', 'POST', body);
}

/*
 * 주보·자료실·갤러리 등록.
 *
 * 세 도메인 모두 서비스 계층은 이미 완성돼 있었고 HTTP 노출만 빠져 있었다 —
 * 이번에 컨트롤러를 붙여 등록·수정·보관·복원이 전부 열렸다.
 */
export interface BulletinInput {
  title: string;
  service_date: string;
  file_id: string;
}

export function createBulletin(body: BulletinInput): Ok<{ id: string }> {
  return write('/church/bulletins', 'POST', body);
}

export function archiveBulletin(id: string): Ok<{ deleted: boolean }> {
  return write(`/church/bulletins/${id}`, 'DELETE');
}

export interface ResourceFileInput {
  title: string;
  file_id: string;
  description?: string | null;
  category?: string | null;
}

export function createResourceFile(body: ResourceFileInput): Ok<{ id: string }> {
  return write('/church/resources', 'POST', body);
}

export function archiveResourceFile(id: string): Ok<{ deleted: boolean }> {
  return write(`/church/resources/${id}`, 'DELETE');
}

export interface GalleryInput {
  title: string;
  description?: string | null;
  /* 행사 기간. 둘 다 선택이고, 끝만 보내면 서버가 거절한다. */
  event_start_date?: string | null;
  event_end_date?: string | null;
}

export function createGallery(body: GalleryInput): Ok<{ id: string }> {
  return write('/church/galleries', 'POST', body);
}

export function archiveGallery(id: string): Ok<{ deleted: boolean }> {
  return write(`/church/galleries/${id}`, 'DELETE');
}

/** 자료 파일. 권한 확인 API가 스트리밍하므로 외부 공개 URL을 만들지 않는다. */
export function resourceDownloadUrl(fileId: string): string {
  return `${getApiConfig().baseUrl}/files/${fileId}/download`;
}

/** fixture 모드에서 화면이 "저장됐다"고 말하지 않도록 상태를 알려 준다. */
export function isLive(): boolean {
  return getApiConfig().live;
}

