import { describe, expect, it } from 'vitest';
import {
  cueTitle,
  formatDuration,
  formatTrackStep,
  PART_LABELS,
  splitBySection,
  sumDuration,
} from '@/features/worship/cue-labels';
import type { Cue } from '@/lib/api/resources/worship';

function cue(over: Partial<Cue> & Pick<Cue, 'id' | 'kind'>): Cue {
  return {
    sort_order: 1,
    song_id: null,
    song_title: null,
    rendition_id: null,
    rendition_artist: null,
    performance_key: null,
    moment_type: null,
    content: null,
    assigned_user_id: null,
    exit_type: 'STOP',
    exit_key: null,
    exit_note: null,
    duration_seconds: null,
    note: null,
    track_steps: [],
    ...over,
  } as Cue;
}

const track = (id: string, seconds: number | null) =>
  cue({ id, kind: 'TRACK', song_title: `곡${id}`, duration_seconds: seconds });
const section = (id: string, title: string | null) =>
  cue({ id, kind: 'MOMENT', moment_type: 'SECTION', content: title });

describe('splitBySection', () => {
  it('구역 Cue를 경계로 나눈다', () => {
    const groups = splitBySection([track('1', 60), section('2', '말씀'), track('3', 60)]);

    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({ title: null });
    expect(groups[1].title).toBe('말씀');
  });

  it('구역 Cue 자체는 어느 그룹에도 들어가지 않는다 — 구분선이다', () => {
    const groups = splitBySection([track('1', 60), section('2', '결단'), track('3', 60)]);

    expect(groups.flatMap((g) => g.cues).map((c) => c.id)).toEqual(['1', '3']);
  });

  it('맨 앞이 구역이면 빈 앞 그룹을 만들지 않는다', () => {
    const groups = splitBySection([section('1', '경배'), track('2', 60)]);

    expect(groups).toHaveLength(1);
    expect(groups[0].title).toBe('경배');
  });

  it('내용이 없는 구역은 "구역"으로 부른다', () => {
    expect(splitBySection([section('1', null), track('2', 60)])[0].title).toBe('구역');
  });

  it('구역이 하나도 없으면 통째로 한 그룹이다', () => {
    const groups = splitBySection([track('1', 60), track('2', 60)]);

    expect(groups).toHaveLength(1);
    expect(groups[0].title).toBeNull();
  });

  it('빈 콘티는 그룹도 없다', () => {
    expect(splitBySection([])).toEqual([]);
  });
});

describe('sumDuration', () => {
  it('미정은 합에서 빼고 개수로 따로 센다', () => {
    // 0으로 더해 버리면 "총 5분"이 실제보다 짧다는 걸 알 수 없다.
    expect(sumDuration([track('1', 300), track('2', null), track('3', 240)])).toEqual({
      seconds: 540,
      unknown: 1,
    });
  });
});

describe('표시', () => {
  it('소요시간이 없으면 미정이다', () => {
    expect(formatDuration(null)).toBe('미정');
  });

  it('딱 떨어지면 분만, 아니면 초까지 쓴다', () => {
    expect(formatDuration(300)).toBe('5분');
    expect(formatDuration(65)).toBe('1분 5초');
  });

  it('제목 없는 곡도 자리를 지킨다', () => {
    expect(cueTitle(cue({ id: '1', kind: 'TRACK' }))).toBe('(곡 미정)');
  });

  it('반복이 1회면 표시하지 않고 2회부터 ×를 붙인다', () => {
    const step = {
      id: 's',
      sort_order: 1,
      part_id: null,
      part_code: null,
      label: '간주',
      repeat_count: 1,
      note: null,
    };
    expect(formatTrackStep(step)).toBe('간주');
    expect(formatTrackStep({ ...step, repeat_count: 2 })).toBe('간주 ×2');
  });

  it('구간 코드가 있으면 한국어 이름으로 바꾼다', () => {
    const step = {
      id: 's',
      sort_order: 1,
      part_id: '1',
      part_code: 'INTRO',
      label: null,
      repeat_count: 1,
      note: null,
    };
    // label보다 코드가 우선이다 — 팀마다 다른 라벨보다 표준 구간명이 읽기 쉽다.
    expect(formatTrackStep(step)).toBe(PART_LABELS.INTRO ?? 'INTRO');
  });
});
