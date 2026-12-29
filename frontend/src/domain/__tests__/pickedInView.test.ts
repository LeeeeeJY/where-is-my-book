import { describe, expect, it } from 'vitest';
import { liftToShow } from '../pickedInView';

/** 휴대폰 412×915 에서 카드가 아래 272px 을 차지한 모양. */
const card = { top: 643, bottom: 915, left: 16, right: 396 };
const spine = (top: number, left = 40) => ({ top, bottom: top + 160, left, right: left + 30 });

describe('꺼낸 책 카드에 가려진 만큼 올리기', () => {
  it('카드 위에 온전히 있으면 움직이지 않는다', () => {
    expect(liftToShow(spine(300), card)).toBe(0);
    // 아래 끝이 카드 위 24px 에 딱 맞을 때까지입니다.
    expect(liftToShow(spine(643 - 24 - 160), card)).toBe(0);
  });

  it('반쯤 가려지면 가려진 만큼과 틈 24px 만 올린다', () => {
    expect(liftToShow(spine(600), card)).toBe(600 + 160 + 24 - 643);
  });

  it('통째로 가려져도 같은 자리까지 올린다', () => {
    const lift = liftToShow(spine(740), card);
    expect(740 + 160 - lift).toBe(643 - 24);
  });

  it('카드가 옆에 있으면(넓은 화면) 움직이지 않는다', () => {
    expect(liftToShow(spine(740, 500), card)).toBe(0);
  });

  it('카드가 화면을 거의 다 차지해도 책의 위가 화면 밖으로 나가지 않는다', () => {
    const tall = { ...card, top: 60, bottom: 360 };
    expect(liftToShow(spine(180), tall)).toBe(180 - 40);
    expect(liftToShow(spine(20), tall)).toBe(0);
  });
});
