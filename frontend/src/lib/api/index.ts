export { getApiConfig, assertLiveAllowed } from '@/lib/api/config';
export { apiRequest } from '@/lib/api/client';
export {
  ApiClientError,
  type ApiSuccess,
  type ApiErrorBody,
  type ListData,
  type PageInfo,
} from '@/lib/api/envelope';
export { listNotices } from '@/lib/api/resources/notices';
export { getAuthMe } from '@/lib/api/resources/auth';
export { listOrders } from '@/lib/api/resources/orders';
export {
  listSongs,
  listSongTags,
  getSong,
  createSong,
  patchSong,
  archiveSong,
  restoreSong,
  type Song,
  type CreateSongBody,
  type PatchSongBody,
  type DeleteSongResult,
  type SongListStatus,
  type ListSongsOptions,
} from '@/lib/api/resources/songs';
export {
  listPraiseSetlists,
  getPraiseSetlist,
  createPraiseSetlist,
  patchPraiseSetlist,
  archivePraiseSetlist,
  restorePraiseSetlist,
  addPraiseSetlistItem,
  reorderPraiseSetlistItems,
  patchPraiseSetlistItem,
  archivePraiseSetlistItem,
  restorePraiseSetlistItem,
  type PraiseSetlist,
  type PraiseSetlistItem,
  type CreatePraiseSetlistBody,
  type PatchPraiseSetlistBody,
  type CreatePraiseSetlistItemBody,
  type PatchPraiseSetlistItemBody,
  type ReorderPraiseSetlistItemsBody,
} from '@/lib/api/resources/praise-setlists';
export {
  listChoirSetlists,
  getChoirSetlist,
  createChoirSetlist,
  patchChoirSetlist,
  archiveChoirSetlist,
  restoreChoirSetlist,
  addChoirSetlistPiece,
  reorderChoirSetlistPieces,
  patchChoirSetlistPiece,
  archiveChoirSetlistPiece,
  restoreChoirSetlistPiece,
  type ChoirSetlist,
  type ChoirSetlistPiece,
  type CreateChoirSetlistBody,
  type PatchChoirSetlistBody,
  type CreateChoirSetlistPieceBody,
  type PatchChoirSetlistPieceBody,
  type ReorderChoirSetlistPiecesBody,
} from '@/lib/api/resources/choir-setlists';
