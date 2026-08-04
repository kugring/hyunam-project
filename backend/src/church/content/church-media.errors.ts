import { ChurchContentError } from './church-content.errors';

/**
 * `source_type`과 `external_url`·`file_id`의 배타 불변식 위반이다.
 * DB의 `chk_church_media_source`와 같은 규칙을 앱에서 먼저 막는다.
 */
export class ChurchMediaSourceError extends ChurchContentError {
  readonly code = 'CHURCH_MEDIA_SOURCE_INVALID';
}
