import { ChurchContentError } from '../content';

/** 커버 사진이 같은 갤러리의 활성 사진을 가리키지 않는 등 갤러리 집합체 불변식 위반이다. */
export class GalleryInvariantError extends ChurchContentError {
  readonly code = 'GALLERY_INVARIANT_VIOLATION';
}
