import { ChurchMediaSourceType } from '@prisma/client';

import {
  resolveChurchMediaSource,
  resolveChurchMediaSourceChange,
  type StoredChurchMediaSource,
} from './church-media-source';
import { ChurchMediaSourceError } from './church-media.errors';

const YOUTUBE_URL = 'https://www.youtube.com/watch?v=abc123';
const FILE_ID = 51n;

function youtubeSource(): StoredChurchMediaSource {
  return {
    source_type: ChurchMediaSourceType.YOUTUBE_LINK,
    external_url: YOUTUBE_URL,
    file_id: null,
  };
}

function fileSource(): StoredChurchMediaSource {
  return {
    source_type: ChurchMediaSourceType.FILE,
    external_url: null,
    file_id: FILE_ID,
  };
}

describe('resolveChurchMediaSource', () => {
  it('YOUTUBE_LINK는 external_url만 남기고 file_id를 null로 만든다', () => {
    expect(
      resolveChurchMediaSource({
        sourceType: ChurchMediaSourceType.YOUTUBE_LINK,
        externalUrl: `  ${YOUTUBE_URL}  `,
      }),
    ).toEqual({
      sourceType: ChurchMediaSourceType.YOUTUBE_LINK,
      externalUrl: YOUTUBE_URL,
      fileId: null,
    });
  });

  it('FILE은 file_id만 남기고 external_url을 null로 만든다', () => {
    expect(
      resolveChurchMediaSource({ sourceType: ChurchMediaSourceType.FILE, fileId: FILE_ID }),
    ).toEqual({
      sourceType: ChurchMediaSourceType.FILE,
      externalUrl: null,
      fileId: FILE_ID,
    });
  });

  it('CHECK를 위반하는 조합을 거절한다', () => {
    expect(() =>
      resolveChurchMediaSource({
        sourceType: ChurchMediaSourceType.YOUTUBE_LINK,
        externalUrl: YOUTUBE_URL,
        fileId: FILE_ID,
      }),
    ).toThrow(ChurchMediaSourceError);
    expect(() =>
      resolveChurchMediaSource({
        sourceType: ChurchMediaSourceType.FILE,
        externalUrl: YOUTUBE_URL,
        fileId: FILE_ID,
      }),
    ).toThrow(ChurchMediaSourceError);
    expect(() =>
      resolveChurchMediaSource({ sourceType: ChurchMediaSourceType.YOUTUBE_LINK }),
    ).toThrow(ChurchMediaSourceError);
    expect(() => resolveChurchMediaSource({ sourceType: ChurchMediaSourceType.FILE })).toThrow(
      ChurchMediaSourceError,
    );
  });

  it('external_url은 절대 http·https URL이어야 한다', () => {
    const reject = (externalUrl: string) =>
      expect(() =>
        resolveChurchMediaSource({
          sourceType: ChurchMediaSourceType.YOUTUBE_LINK,
          externalUrl,
        }),
      ).toThrow(ChurchMediaSourceError);

    reject('   ');
    reject('watch?v=abc123');
    reject('ftp://example.com/a.mp4');
    reject('javascript:alert(1)');
    reject(`https://example.com/${'a'.repeat(1_001)}`);
  });

  it('http URL과 youtube 외 호스트도 허용한다', () => {
    expect(
      resolveChurchMediaSource({
        sourceType: ChurchMediaSourceType.YOUTUBE_LINK,
        externalUrl: 'http://youtu.be/abc123',
      }).externalUrl,
    ).toBe('http://youtu.be/abc123');
    expect(
      resolveChurchMediaSource({
        sourceType: ChurchMediaSourceType.YOUTUBE_LINK,
        externalUrl: 'https://www.youtube-nocookie.com/embed/abc123',
      }).externalUrl,
    ).toBe('https://www.youtube-nocookie.com/embed/abc123');
  });
});

describe('resolveChurchMediaSourceChange', () => {
  it('source를 건드리지 않으면 null을 돌려준다', () => {
    expect(resolveChurchMediaSourceChange(youtubeSource(), {})).toBeNull();
  });

  it('같은 source 안에서 값만 바꾼다', () => {
    expect(
      resolveChurchMediaSourceChange(youtubeSource(), {
        externalUrl: 'https://youtu.be/xyz789',
      }),
    ).toEqual({
      sourceType: ChurchMediaSourceType.YOUTUBE_LINK,
      externalUrl: 'https://youtu.be/xyz789',
      fileId: null,
    });
    expect(resolveChurchMediaSourceChange(fileSource(), { fileId: 52n })).toEqual({
      sourceType: ChurchMediaSourceType.FILE,
      externalUrl: null,
      fileId: 52n,
    });
  });

  it('source_type만 바꾸면 새 source의 값이 없으므로 거절한다', () => {
    expect(() =>
      resolveChurchMediaSourceChange(youtubeSource(), {
        sourceType: ChurchMediaSourceType.FILE,
      }),
    ).toThrow(ChurchMediaSourceError);
    expect(() =>
      resolveChurchMediaSourceChange(fileSource(), {
        sourceType: ChurchMediaSourceType.YOUTUBE_LINK,
      }),
    ).toThrow(ChurchMediaSourceError);
  });

  it('새 source 값을 함께 보내면 전환하고 반대편을 null로 정리한다', () => {
    expect(
      resolveChurchMediaSourceChange(youtubeSource(), {
        sourceType: ChurchMediaSourceType.FILE,
        fileId: FILE_ID,
      }),
    ).toEqual({
      sourceType: ChurchMediaSourceType.FILE,
      externalUrl: null,
      fileId: FILE_ID,
    });
    expect(
      resolveChurchMediaSourceChange(fileSource(), {
        sourceType: ChurchMediaSourceType.YOUTUBE_LINK,
        externalUrl: YOUTUBE_URL,
      }),
    ).toEqual({
      sourceType: ChurchMediaSourceType.YOUTUBE_LINK,
      externalUrl: YOUTUBE_URL,
      fileId: null,
    });
  });

  it('반대편 컬럼을 함께 채우려는 수정을 거절한다', () => {
    expect(() =>
      resolveChurchMediaSourceChange(youtubeSource(), { fileId: FILE_ID }),
    ).toThrow(ChurchMediaSourceError);
    expect(() =>
      resolveChurchMediaSourceChange(fileSource(), { externalUrl: YOUTUBE_URL }),
    ).toThrow(ChurchMediaSourceError);
  });

  it('현재 source의 값을 null로 지우려는 수정을 거절한다', () => {
    expect(() =>
      resolveChurchMediaSourceChange(youtubeSource(), { externalUrl: null }),
    ).toThrow(ChurchMediaSourceError);
    expect(() => resolveChurchMediaSourceChange(fileSource(), { fileId: null })).toThrow(
      ChurchMediaSourceError,
    );
  });
});
