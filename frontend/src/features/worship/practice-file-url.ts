import { getApiConfig } from '@/lib/api/config';

/**
 * FileObject 스트리밍 URL.
 * 계약: GET /files/:id/download (JWT + FileAccessGuard).
 * fixture 모드(VITE_API_LIVE≠true)에서는 null — 페이지 미리보기 URL을 쓴다.
 */
export function practiceFileDownloadUrl(fileId: string | null | undefined): string | null {
  if (!fileId) return null;
  const config = getApiConfig();
  if (!config.live) return null;
  const base = config.baseUrl.replace(/\/$/, '');
  return `${base}/files/${fileId}/download`;
}
