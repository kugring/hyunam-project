import { apiRequest } from '@/lib/api/client';
import { getApiConfig } from '@/lib/api/config';
import type { ApiSuccess } from '@/lib/api/envelope';
import { fixtureOk } from '@/lib/api/fixtures';
import { MANAGE_POSITIONS } from '@/features/church/manage-fixtures';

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

export function archiveCommunityPost(id: string): Ok<{ deleted: boolean }> {
  return write(`/church/community/${id}`, 'DELETE');
}

export interface DepartmentInput {
  name: string;
  category: string;
  description?: string | null;
  sort_order: number;
}

export function createDepartment(body: DepartmentInput): Ok<{ id: string }> {
  return write('/church/departments', 'POST', body);
}

export function createOther(body: { name: string; description?: string | null }): Ok<{ id: string }> {
  return write('/church/others', 'POST', body);
}

/** 자료 파일. 권한 확인 API가 스트리밍하므로 외부 공개 URL을 만들지 않는다. */
export function resourceDownloadUrl(fileId: string): string {
  return `${getApiConfig().baseUrl}/files/${fileId}/download`;
}

/** fixture 모드에서 화면이 "저장됐다"고 말하지 않도록 상태를 알려 준다. */
export function isLive(): boolean {
  return getApiConfig().live;
}

