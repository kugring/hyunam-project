/** TTS 대상 주문 요약 — 서비스 계층이 Order에서 뽑아 넘긴다. */
export interface TtsOrderInput {
  call_name?: string | null; // 게스트 호출명
  nickname?: string | null;
  name: string;
  position?: string | null;
  is_group_account?: boolean;
  items: { menu_name: string; quantity: number }[];
}

/** 호출명 결정 — 게스트는 call_name, 회원은 nickname ?? name (정책 §2.5). */
export function resolveCallName(o: TtsOrderInput): string {
  if (o.call_name) return o.call_name;
  return o.nickname && o.nickname.length > 0 ? o.nickname : o.name;
}

/** 평문 안내 문구 (TTS 실패 시 화면 폴백용). */
export function buildAnnounceText(o: TtsOrderInput): string {
  const who = resolveCallName(o);
  const menus = o.items.map((i) => `${i.menu_name} ${i.quantity}잔`).join(', ');
  const suffix = o.is_group_account ? '' : '님';
  return `${who}${suffix}, 주문하신 ${menus} 나왔습니다.`;
}

/**
 * SSML 생성 — 레거시 FileServiceImplement.generateSsml 이식.
 * 볼륨/강조/앞부분 무음(첫 글자 잘림 방지)까지 반영.
 */
export function buildOrderSsml(o: TtsOrderInput): string {
  const who = resolveCallName(o);
  const parts: string[] = [];
  parts.push('<speak>');
  parts.push('<prosody volume="x-loud">');
  parts.push('<emphasis level="strong">');
  parts.push('<break time="200ms"/>');
  parts.push(escapeSsml(who));
  parts.push(' ');

  // 호칭: 단체는 "님" 생략, 직함 있으면 "{직함}님,", 없으면 "님,"
  if (o.is_group_account) {
    parts.push(',');
  } else if (o.position) {
    parts.push(`${escapeSsml(o.position)}님,`);
  } else {
    parts.push('님,');
  }

  parts.push(' 주문하신 ');
  for (const item of o.items) {
    parts.push(`${escapeSsml(item.menu_name)} ${item.quantity}잔, `);
  }
  parts.push('나왔습니다.');
  parts.push('</emphasis>');
  parts.push('</prosody>');
  parts.push('</speak>');
  return parts.join('');
}

function escapeSsml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
