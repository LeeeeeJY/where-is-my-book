/** 화면 위의 자리. `getBoundingClientRect` 와 같은 기준입니다. */
export type Box = { top: number; bottom: number; left: number; right: number };

/** 책의 아래 끝과 카드 사이에 남기는 틈. 책이 선 선반 판까지 보입니다. */
const BELOW = 24;
/** 책의 위에 남기는 틈. 꺼낸 책은 16px 올라오고 그 위로 서표가 더 나옵니다. */
const ABOVE = 40;

/**
 * 꺼낸 책 카드가 그 책을 가릴 때 화면을 얼마나 올릴지. 가리지 않으면 0 입니다.
 *
 * <p><b>가려진 만큼만 올립니다.</b> 가운데로 옮기거나 늘 같은 자리에 세우면, 이미 잘 보이는 책을
 * 눌렀을 때도 책장이 움직여 누른 자리를 잃습니다.
 *
 * @param spine 책이 <b>꽂혀 있을 때</b>의 자리. 꺼내며 올라오는 움직임은 넣지 않습니다
 */
export function liftToShow(spine: Box, card: Box): number {
  // 넓은 화면에서는 카드가 옆 칸에 있어 높이가 겹쳐도 가리지 않습니다.
  if (spine.right <= card.left || spine.left >= card.right) return 0;
  const covered = spine.bottom + BELOW - card.top;
  // 카드가 화면을 거의 다 차지하면 다 드러낼 수 없습니다. 그때는 책의 위쪽을 지킵니다.
  return Math.max(0, Math.min(covered, spine.top - ABOVE));
}

/** 책등이 꽂혀 있을 때의 자리. `offsetTop` 은 꺼내며 올라오는 `transform` 을 세지 않습니다. */
export function restingBox(spine: HTMLElement): Box {
  const parent = spine.offsetParent?.getBoundingClientRect();
  const top = (parent?.top ?? 0) + spine.offsetTop;
  const left = (parent?.left ?? 0) + spine.offsetLeft;
  return { top, bottom: top + spine.offsetHeight, left, right: left + spine.offsetWidth };
}
