import { RealtimeEmitter } from './realtime-emitter';

describe('RealtimeEmitter', () => {
  it('server 준비 전에는 거부', () => {
    const emitter = new RealtimeEmitter();
    expect(() => emitter.emitToRooms(['keeper:cafe'], 'x', {})).toThrow(/준비되지 않았습니다/);
  });

  it('room마다 emit한다', () => {
    const emitter = new RealtimeEmitter();
    const to = jest.fn().mockReturnValue({ emit: jest.fn() });
    emitter.setServer({ to } as never);
    emitter.emitToRooms(['a', 'b'], 'evt', { ok: true });
    expect(to).toHaveBeenCalledWith('a');
    expect(to).toHaveBeenCalledWith('b');
  });
});
