import {
  buildExitSignature,
  buildTrackStepSignature,
  computePracticeSourceFingerprint,
  type PracticeSourceSnapshot,
} from './practice-fingerprint';

const BASE: PracticeSourceSnapshot = {
  cueId: 61n,
  title: '약할 때 강함되시네',
  artist: '마커스워십',
  sortOrder: 1,
  performanceKey: 'D',
  itemNote: null,
  exitSignature: 'SEGUE||드럼 필인',
  trackSteps: ['INTRO|x1', 'A|x1', 'B|x2'],
  fileId: 201n,
  fileChecksum: 'abc123',
};

describe('computePracticeSourceFingerprint', () => {
  it('같은 입력은 같은 값이다', () => {
    expect(computePracticeSourceFingerprint(BASE)).toBe(
      computePracticeSourceFingerprint({ ...BASE }),
    );
  });

  it('64자 hex다', () => {
    expect(computePracticeSourceFingerprint(BASE)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('진행표가 바뀌면 달라진다', () => {
    expect(
      computePracticeSourceFingerprint({ ...BASE, trackSteps: ['INTRO|x1', 'A|x1', 'B|x3'] }),
    ).not.toBe(computePracticeSourceFingerprint(BASE));
  });

  it('진행표 순서가 바뀌면 달라진다 — 순서가 곧 진행이다', () => {
    expect(
      computePracticeSourceFingerprint({ ...BASE, trackSteps: ['A|x1', 'INTRO|x1', 'B|x2'] }),
    ).not.toBe(computePracticeSourceFingerprint(BASE));
  });

  it('넘김 약속이 바뀌면 달라진다', () => {
    expect(
      computePracticeSourceFingerprint({ ...BASE, exitSignature: 'STOP||' }),
    ).not.toBe(computePracticeSourceFingerprint(BASE));
  });

  it('파일 ID가 같아도 내용이 바뀌면 달라진다', () => {
    expect(
      computePracticeSourceFingerprint({ ...BASE, fileChecksum: 'def456' }),
    ).not.toBe(computePracticeSourceFingerprint(BASE));
  });

  it('연주키가 바뀌면 달라진다', () => {
    expect(computePracticeSourceFingerprint({ ...BASE, performanceKey: 'E' })).not.toBe(
      computePracticeSourceFingerprint(BASE),
    );
  });
});

describe('signature 헬퍼', () => {
  it('넘김 약속 셋 중 하나만 달라도 서명이 갈린다', () => {
    const base = { exitType: 'SEGUE', exitKey: null, exitNote: null };
    expect(buildExitSignature(base)).not.toBe(
      buildExitSignature({ ...base, exitType: 'STOP' }),
    );
    expect(buildExitSignature(base)).not.toBe(buildExitSignature({ ...base, exitKey: 'E' }));
    expect(buildExitSignature(base)).not.toBe(buildExitSignature({ ...base, exitNote: '메모' }));
  });

  it('진행표 줄은 Part·label·반복을 함께 편다', () => {
    expect(buildTrackStepSignature({ partCode: 'B', label: null, repeatCount: 2 })).toBe('B|x2');
    expect(buildTrackStepSignature({ partCode: null, label: '간주', repeatCount: 1 })).toBe(
      '|간주x1',
    );
  });
});
