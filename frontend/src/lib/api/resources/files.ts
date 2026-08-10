import { apiRequest } from '@/lib/api/client';
import { getApiConfig } from '@/lib/api/config';
import type { ApiSuccess } from '@/lib/api/envelope';
import { fixtureOk } from '@/lib/api/fixtures';

export interface FileObject {
  id: string;
  original_name: string;
  mime_type: string;
  size: string;
  checksum: string | null;
  access_scope: string;
  minimum_authority_level: number | null;
  uploaded_by_user_id: string;
}

/** 업로드가 받는 접근 범위. 기본은 PUBLIC(인증 사용자)이다. */
export type FileAccessScope = 'PUBLIC' | 'POSITION_LEVEL' | 'TEAM_MEMBER';

/**
 * 파일 업로드. OpenAPI `POST /files`
 *
 * 악보는 팀 자료라 기본을 `TEAM_MEMBER`로 둔다. 콘티·연습 역참조로 소속을 따져
 * 그 팀 사람만 내려받는다 — 교회 전체에 공개할 이유가 없다.
 *
 * fixture 모드에서는 업로드할 서버가 없다. 저장된 척하지 않고 그대로 실패시킨다 —
 * "올라갔는데 안 보인다"가 제일 나쁜 상태다.
 */
export async function uploadFile(
  file: File,
  options?: { accessScope?: FileAccessScope; signal?: AbortSignal },
): Promise<ApiSuccess<FileObject>> {
  const config = getApiConfig();
  if (!config.live) {
    throw new Error('파일 업로드는 실 서버에 연결했을 때만 됩니다.');
  }

  const form = new FormData();
  form.append('file', file);
  form.append('access_scope', options?.accessScope ?? 'TEAM_MEMBER');

  return apiRequest<FileObject>({
    path: '/files',
    method: 'POST',
    body: form,
    signal: options?.signal,
    config,
  });
}

/** 파일 바이트는 권한 확인 API가 스트리밍한다. 외부 공개 URL을 만들지 않는다. */
export function fileDownloadUrl(fileId: string): string {
  return `${getApiConfig().baseUrl}/files/${fileId}/download`;
}

/** 업로드한 파일을 출처본 악보로 잇는다. OpenAPI `POST /worship/renditions/{id}/scores` */
export async function addRenditionScore(
  renditionId: string,
  body: { file_id: string; key?: string | null; page_count?: number | null },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ id: string; key: string | null; page_count: number | null }>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk(
      { id: `sc${Date.now()}`, key: body.key ?? null, page_count: body.page_count ?? null },
      'fixture-score-add',
    );
  }
  return apiRequest<{ id: string; key: string | null; page_count: number | null }>({
    path: `/worship/renditions/${renditionId}/scores`,
    method: 'POST',
    body,
    signal: options?.signal,
    config,
  });
}

/**
 * 연습방 곡의 악보 바꿔 끼우기. OpenAPI `POST /worship/practice-room-items/{itemId}/versions`
 *
 * 버전은 불변이라 고치는 게 아니라 새 버전을 붙인다. `expected_current_version_id`는
 * 낙관적 잠금이다 — 그 사이 다른 사람이 고쳤으면 409로 되돌린다.
 */
export async function createPracticeManualVersion(
  practiceRoomItemId: string,
  body: {
    expected_current_version_id: string;
    source_file_id?: string | null;
    performance_key?: string | null;
    item_note?: string | null;
  },
  options?: { signal?: AbortSignal },
): Promise<ApiSuccess<{ practice_item_version_id: string }>> {
  const config = getApiConfig();
  if (!config.live) {
    return fixtureOk({ practice_item_version_id: `v${Date.now()}` }, 'fixture-manual-version');
  }
  return apiRequest<{ practice_item_version_id: string }>({
    path: `/worship/practice-room-items/${practiceRoomItemId}/versions`,
    method: 'POST',
    body,
    signal: options?.signal,
    config,
  });
}
