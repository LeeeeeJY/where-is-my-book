import { useCallback, useRef, useState } from 'react';
import { EMPTY_BOOKSHELF } from '../domain/bookshelf';
import type { Bookshelf } from '../domain/bookshelf';
import { editBookshelf, loadBookshelf } from '../domain/bookshelfStorage';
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

  return { ...state, onEdit };
}
