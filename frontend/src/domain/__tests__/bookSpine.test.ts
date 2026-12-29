import { describe, expect, it } from 'vitest';
import { advanceOf, spineLook } from '../bookSpine';

const length = (text: string) => [...text].reduce((sum, char) => sum + advanceOf(char), 0);
const ids = Array.from({ length: 2000 }, (_, i) => String(9788900000000 + i * 7));

describe('책등의 생김새', () => {
  /**
   * **이 값이 바뀌었으면 시험을 고치지 말고 규칙을 되돌리세요.** 저장하는 것은 ISBN 뿐이라,
   * 규칙이 바뀌면 이미 책을 꽂은 모든 사람의 책장이 다른 모습이 됩니다.
   */
  it('대표적인 책의 생김새가 고정되어 있다', () => {
    const looks = [
      ['9788983711892', '코스모스'],
      ['9788937460449', '데미안'],
      ['9788932917245', '어린 왕자'],
      ['9791161571188', '불편한 편의점'],
      ['9788993178692', '우리가 빛의 속도로 갈 수 없다면'],
    ].map(([id, title]) => {
      const { background, ink, shape, width, height, text } = spineLook(id, title);
      return [background, ink, shape, width, height, text].join(' ');
    });
    expect(looks).toMatchInlineSnapshot(`
      [
        "#4f7a3a #ffffff block 28 156 코스모스",
        "#e8d9b5 #15181d lines 40 132 데미안",
        "#6b7480 #ffffff bands 28 144 어린 왕자",
        "#2f6f7e #ffffff bands 32 156 불편한 편의점",
        "#3b4a8c #ffffff block 32 156 우리가 빛의",
      ]
    `);
  });

  it('같은 책은 언제 물어도 같다', () => {
    expect(spineLook(ids[3], '모순')).toEqual(spineLook(ids[3], '모순'));
  });

  it('색 열둘과 모양 넷, 폭 넷, 높이 넷이 전부 나온다', () => {
    const looks = ids.map((id) => spineLook(id, '모순'));
    const kinds = (key: 'background' | 'shape' | 'width' | 'height') =>
      new Set(looks.map((look) => look[key])).size;
    expect([kinds('background'), kinds('shape'), kinds('width'), kinds('height')]).toEqual([
      12, 4, 4, 4,
    ]);
  });

  it('어떤 제목도 고른 높이를 넘지 않는다', () => {
    for (const title of [
      '모순',
      '1984',
      '우리가 빛의 속도로 갈 수 없다면',
      'HARRY POTTER AND THE PHILOSOPHER’S STONE',
      'WWWWWWWWWWWWWWWWWWWW',
      '論語',
      '😀😀😀😀😀😀😀😀😀😀😀😀',
    ]) {
      for (const id of ids.slice(0, 200)) {
        const look = spineLook(id, title);
        expect(length(look.text), title).toBeLessThanOrEqual(look.textRoom);
        expect(look.text.length, title).toBeGreaterThan(0);
        // 앞에서부터 글자 단위로 자른 것이어야 합니다.
        expect([...title].slice(0, [...look.text].length).join('')).toBe(look.text);
      }
    }
  });

  it('다 들어가는 높이가 있으면 자르지 않고, 없으면 가장 높은 책등이다', () => {
    for (const id of ids.slice(0, 200)) {
      expect(spineLook(id, '코스모스').text).toBe('코스모스');
      expect(spineLook(id, '우리가 빛의 속도로 갈 수 없다면').height).toBe(156);
    }
  });
});
