/**
 * 책등의 생김새. <b>한 번 정하면 바꾸지 않습니다.</b>
 *
 * <p>대표 ISBN 에서 수 하나를 만들고 그 수로 색·모양·폭·높이를 고릅니다. 저장하는 것은 ISBN
 * 뿐이므로, 수를 만드는 방법이나 아래 목록의 <b>차례 하나만 바꿔도 모든 사람의 책장이 다른
 * 모습이 됩니다.</b> 색을 더하는 것도 마찬가지입니다. 나누는 수가 바뀌기 때문입니다.
 * `__tests__/bookSpine.test.ts` 가 대표적인 ISBN 의 결과를 고정합니다.
 */
const PAPER = '#ffffff';
const INK = '#15181d';

/** (바탕, 글자). */
const COLORS = [
  ['#2f6f7e', PAPER],
  ['#7a2e3b', PAPER],
  ['#d9a441', INK],
  ['#3b4a8c', PAPER],
  ['#4f7a3a', PAPER],
  ['#b5452f', PAPER],
  ['#e8d9b5', INK],
  ['#5b3a6e', PAPER],
  ['#8fb8a8', INK],
  ['#1f2a44', PAPER],
  ['#b07aa1', INK],
  ['#6b7480', PAPER],
] as const;

/**
 * 모양 넷: 두 줄, 위아래 띠, 종이 이름표, 아래 굵은 띠. `taken` 은 제목이 쓸 수 없는 높이
 * (위 여백 + 아래에 비워 두는 높이 + 이름표의 안쪽 여백)입니다. 띠는 CSS 가 그립니다.
 */
const SHAPES = [
  { shape: 'lines', taken: 12 + 30 },
  { shape: 'bands', taken: 22 + 22 },
  { shape: 'label', taken: 14 + 22 + 10 },
  { shape: 'block', taken: 12 + 44 },
] as const;

const WIDTHS = [28, 32, 36, 40] as const;
const HEIGHTS = [120, 132, 144, 156] as const;

export type SpineLook = {
  background: string;
  ink: string;
  shape: (typeof SHAPES)[number]['shape'];
  width: number;
  height: number;
  /** 책등에 적는 글자. 다 들어가지 않으면 들어가는 데까지입니다. */
  text: string;
  /** 제목이 쓸 수 있는 높이. */
  textRoom: number;
};

/** ISBN 의 글자들에서 32비트 수 하나. FNV-1a 를 돌리고, 끝자리만 다른 번호가 흩어지게 섞습니다. */
function numberOf(id: string): number {
  let n = 0x811c9dc5;
  for (let i = 0; i < id.length; i += 1) n = Math.imul(n ^ id.charCodeAt(i), 0x01000193);
  n = Math.imul(n ^ (n >>> 16), 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
  return (n ^ (n >>> 16)) >>> 0;
}

/**
 * 갈무리11 12px 에 자간 2px 일 때 한 글자가 세로로 차지하는 길이. <b>실제보다 짧으면 안 됩니다.</b>
 *
 * <p>설계 문서는 한글 14, 그 밖 9 로 어림했는데 브라우저에서 재 보니 한글은 16, 라틴은 5~12
 * 였습니다(2026-12-29). 세로쓰기에서 서 있는 글자의 길이는 글자 크기 12 가 아니라 글꼴의
 * 위아래 높이 14 에서 나옵니다. 짧게 어림하면 제목이 글자 가운데에서 잘립니다. 아스키
 * 글자는 눕고, 그 밖(한글, 한자, 가나, 따옴표, 기호)은 거의 다 섭니다. 눕는 것이 섞여 있어도
 * 16 을 넘지 않습니다.
 */
export function advanceOf(char: string): number {
  if (char === ' ') return 7;
  if (char.codePointAt(0)! > 0x7f) return 16;
  if ('%@MWmw'.includes(char)) return 12;
  return 'CGOQU'.includes(char) ? 11 : 10;
}

export function spineLook(id: string, title: string): SpineLook {
  const n = numberOf(id);
  const [background, ink] = COLORS[n % 12];
  const { shape, taken } = SHAPES[Math.floor(n / 12) % 4];
  const width = WIDTHS[Math.floor(n / 48) % 4];

  const chars = [...title.trim()];
  const need = chars.reduce((sum, char) => sum + advanceOf(char), 0);
  const fits = HEIGHTS.filter((height) => height - taken >= need);
  const height = fits.length > 0 ? fits[Math.floor(n / 192) % fits.length] : 156;
  const textRoom = height - taken;

  let text = '';
  let used = 0;
  for (const char of chars) {
    used += advanceOf(char);
    if (used > textRoom) break;
    text += char;
  }
  return { background, ink, shape, width, height, text: text.trim(), textRoom };
}
