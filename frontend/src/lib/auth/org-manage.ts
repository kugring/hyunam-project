/**
 * ORG_MANAGE 보유 여부.
 * permissions가 없거나 배열이 아니면 fail-closed(권한 없음).
 */
export function hasOrgManagePermission(me: unknown): boolean {
  if (!me || typeof me !== 'object') return false;
  const permissions = (me as { permissions?: unknown }).permissions;
  if (!Array.isArray(permissions)) return false;
  return permissions.some(
    (item) =>
      !!item &&
      typeof item === 'object' &&
      (item as { permission_code?: string }).permission_code === 'ORG_MANAGE',
  );
}
