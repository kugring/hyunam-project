import {
  computePracticeSourceFingerprint,
  type PracticeSourceSnapshot,
} from './practice-fingerprint';

function snapshot(overrides: Partial<PracticeSourceSnapshot> = {}): PracticeSourceSnapshot {
  return {
    kind: 'PRAISE_SETLIST_ITEM',
    sourceId: 71n,
    title: '주 은혜임을',
    artist: '어노인팅',
    sortOrder: 1,
    performanceKey: 'G',
    tempoNote: '♩=72',
    repeatNote: '후렴 2회',
    itemNote: null,
    fileId: 51n,
    fileChecksum: 'a'.repeat(64),
    ...overrides,
  };
}

describe('computePracticeSourceFingerprint', () => {
  it('SHA-256 hex 64자를 만든다', () => {
    expect(computePracticeSourceFingerprint(snapshot())).toMatch(/^[0-9a-f]{64}$/);
  });

  it('같은 입력은 항상 같은 값을 만든다', () => {
    expect(computePracticeSourceFingerprint(snapshot())).toBe(
      computePracticeSourceFingerprint(snapshot()),
    );
  });

  it('객체 키 순서가 달라도 같은 값을 만든다', () => {
    const reordered: PracticeSourceSnapshot = {
      fileChecksum: 'a'.repeat(64),
      fileId: 51n,
      itemNote: null,
      repeatNote: '후렴 2회',
      tempoNote: '♩=72',
      performanceKey: 'G',
      sortOrder: 1,
      artist: '어노인팅',
      title: '주 은혜임을',
      sourceId: 71n,
      kind: 'PRAISE_SETLIST_ITEM',
    };

    expect(computePracticeSourceFingerprint(reordered)).toBe(
      computePracticeSourceFingerprint(snapshot()),
    );
  });

  it('어느 필드가 바뀌어도 값이 달라진다', () => {
    const base = computePracticeSourceFingerprint(snapshot());
    const changed: Partial<PracticeSourceSnapshot>[] = [
      { kind: 'CHOIR_SETLIST_PIECE' },
      { sourceId: 72n },
      { title: '다른 곡' },
      { artist: null },
      { sortOrder: 2 },
      { performanceKey: 'A' },
      { tempoNote: null },
      { repeatNote: null },
      { itemNote: '메모' },
      { fileId: 52n },
      { fileChecksum: 'b'.repeat(64) },
    ];

    for (const override of changed) {
      expect(computePracticeSourceFingerprint(snapshot(override))).not.toBe(base);
    }
  });

  it('파일 ID가 같아도 checksum이 다르면 다른 값이다', () => {
    // 악보를 같은 FileObject로 교체하는 일은 없지만, 내용 변경을 놓치지 않는지 고정한다.
    expect(computePracticeSourceFingerprint(snapshot({ fileChecksum: 'c'.repeat(64) }))).not.toBe(
      computePracticeSourceFingerprint(snapshot()),
    );
  });

  it('null과 빈 문자열을 구분한다', () => {
    expect(computePracticeSourceFingerprint(snapshot({ artist: null }))).not.toBe(
      computePracticeSourceFingerprint(snapshot({ artist: '' })),
    );
  });

  it('BIGINT를 10진 문자열로 다뤄 큰 ID에서도 정밀도를 잃지 않는다', () => {
    expect(
      computePracticeSourceFingerprint(snapshot({ sourceId: 9_007_199_254_740_993n })),
    ).not.toBe(computePracticeSourceFingerprint(snapshot({ sourceId: 9_007_199_254_740_992n })));
  });
});
