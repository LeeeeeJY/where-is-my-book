/**
 * 누른 단추가 사라지면서 떨어진 키보드 초점을, 그 자리에 새로 나온 단추로 옮깁니다. `ref` 로
 * 겁니다.
 *
 * <p>초점이 `<body>` 로 떨어졌을 때만 옮깁니다. 다른 것을 쓰고 있는 사람에게서 빼앗지 않습니다.
 * `preventScroll` 이 없으면 휴대폰에서 화면이 그 단추로 튑니다.
 */
export function keepFocus(element: HTMLElement | null): void {
  if (element && document.activeElement === document.body) element.focus({ preventScroll: true });
}
