import { buildAnnounceText, buildOrderSsml, resolveCallName, TtsOrderInput } from './ssml.builder';

const base: TtsOrderInput = {
  name: '홍길동',
  items: [{ menu_name: '아메리카노', quantity: 2 }],
};

describe('resolveCallName', () => {
  it('게스트는 call_name 우선', () => {
    expect(resolveCallName({ ...base, call_name: '다윗' })).toBe('다윗');
  });
  it('회원은 nickname ?? name', () => {
    expect(resolveCallName({ ...base, nickname: '길동이' })).toBe('길동이');
    expect(resolveCallName(base)).toBe('홍길동');
  });
});

describe('buildAnnounceText', () => {
  it('회원 문구', () => {
    expect(buildAnnounceText({ ...base, nickname: '길동이' })).toBe(
      '길동이님, 주문하신 아메리카노 2잔 나왔습니다.',
    );
  });
  it('단체 계정은 "님" 생략', () => {
    expect(buildAnnounceText({ ...base, is_group_account: true })).toBe(
      '홍길동, 주문하신 아메리카노 2잔 나왔습니다.',
    );
  });
});

describe('buildOrderSsml', () => {
  it('SSML 골격(speak/prosody/emphasis)과 메뉴 포함', () => {
    const ssml = buildOrderSsml({ ...base, call_name: '다윗' });
    expect(ssml.startsWith('<speak>')).toBe(true);
    expect(ssml).toContain('<prosody volume="x-loud">');
    expect(ssml).toContain('다윗');
    expect(ssml).toContain('아메리카노 2잔');
    expect(ssml.endsWith('</speak>')).toBe(true);
  });
  it('특수문자 이스케이프', () => {
    const ssml = buildOrderSsml({ ...base, name: 'A&B', items: [{ menu_name: '<라떼>', quantity: 1 }] });
    expect(ssml).toContain('A&amp;B');
    expect(ssml).toContain('&lt;라떼&gt;');
  });
});
