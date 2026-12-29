import { useCallback, useEffect, useRef, useState } from 'react';
import { EMPTY_BOOKSHELF } from '../domain/bookshelf';
import type { Bookshelf } from '../domain/bookshelf';
import { BOOKSHELF_KEY, editBookshelf, loadBookshelf } from '../domain/bookshelfStorage';
import type { BookshelfState } from '../domain/bookshelfStorage';

/**
 * 책장을 들고 있는 곳. 고칠 때마다 이 기기에 적습니다.
 *
 * <p>`edit` 은 고치는 함수를 <b>그 자리에서 한 번</b> 부릅니다. 저장이 딸린 일이라, 두 번 부를
 * 수 있는 `setState` 의 함수 안에 넣지 않습니다.
 */
export function useBookshelf() {
  const [state, setState] = useState<BookshelfState>(() => ({
    shelf: loadBookshelf() ?? EMPTY_BOOKSHELF,
    saved: true,
  }));
  const latest = useRef(state);

  const onEdit = useCallback((change: (shelf: Bookshelf) => Bookshelf) => {
    latest.current = editBookshelf(latest.current, change);
    setState(latest.current);
  }, []);

  /*
   * 다른 창이 고치면 이 창도 따라갑니다. 따라가지 않으면 이 창에서 내보낸 파일에 저쪽에서 꽂은
   * 책이 빠지는데, 사람은 그것을 온전한 사본으로 압니다. 이 창의 것이 저장되지 않은 상태면
   * 화면에만 있는 책을 잃으므로 따라가지 않습니다. `storage` 는 고친 창에는 오지 않습니다.
   */
  useEffect(() => {
    const follow = (event: StorageEvent) => {
      if (event.key !== BOOKSHELF_KEY || !latest.current.saved) return;
      const shelf = loadBookshelf();
      if (shelf === null) return;
      latest.current = { shelf, saved: true };
      setState(latest.current);
    };
    window.addEventListener('storage', follow);
    return () => window.removeEventListener('storage', follow);
  }, []);

  return { ...state, onEdit };
}
