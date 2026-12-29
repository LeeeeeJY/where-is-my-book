import { EMPTY_BOOKSHELF, WALLS } from './bookshelf';
import type { Bookshelf, ShelvedBook } from './bookshelf';
import { cleanBook } from './bookshelfFile';

/**
 * 책장을 이 기기의 브라우저에 적고 읽습니다. 다른 곳으로는 보내지 않습니다.
 *
 * <p><b>고른 도서관(`selectionStorage.ts`)과 달리 실패를 삼키지 않습니다.</b> 도서관은 다시
 * 고르면 되지만 독서 기록은 되찾을 길이 없습니다. 적었는지를 돌려주고, 화면이 그것으로
 * 「저장할 수 없습니다」를 띄웁니다.
 */
export const BOOKSHELF_KEY = 'wimb.bookshelf.v1';

export type BookshelfStore = Pick<Storage, 'getItem' | 'setItem'>;

/** `localStorage` 는 막힌 브라우저에서 <b>꺼내는 것만으로도</b> 예외를 던집니다. */
const deviceStore: BookshelfStore = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
};

/** 저장된 책장. 없거나 읽을 수 없으면 `null` 입니다. 모양이 틀린 기록은 그 건만 버립니다. */
export function loadBookshelf(store: BookshelfStore = deviceStore): Bookshelf | null {
  try {
    const saved = JSON.parse(store.getItem(BOOKSHELF_KEY) ?? 'null') as {
      v?: unknown;
      wall?: unknown;
      books?: unknown;
    } | null;
    if (saved === null || saved.v !== 1 || !Array.isArray(saved.books)) return null;
    return {
      wall: WALLS.find(({ color }) => color === saved.wall)?.color ?? EMPTY_BOOKSHELF.wall,
      books: saved.books.map(cleanBook).filter((book): book is ShelvedBook => book !== null),
    };
  } catch {
    return null;
  }
}

/** 적었으면 참. 사생활 보호 모드나 공간 부족이면 거짓입니다. */
export function saveBookshelf(shelf: Bookshelf, store: BookshelfStore = deviceStore): boolean {
  try {
    store.setItem(BOOKSHELF_KEY, JSON.stringify({ v: 1, ...shelf }));
    return true;
  } catch {
    return false;
  }
}

export type BookshelfState = {
  shelf: Bookshelf;
  /** 마지막으로 고친 것이 기기에 적혔는지. */
  saved: boolean;
};

/**
 * 책장을 고치고 적습니다.
 *
 * <p>창을 둘 띄워 둔 사람이 한쪽의 기록을 덮지 않도록 <b>저장된 것을 다시 읽고 그 위에
 * 고칩니다.</b> 다만 지난번에 적지 못했다면 저장된 것이 화면보다 옛것이고, 읽히지 않는다면
 * 그사이 지워진 것입니다. 그 둘은 화면에 보이던 책장 위에 고칩니다. 옛것이나 빈 것 위에
 * 고치면 눈앞의 책이 말없이 사라집니다.
 */
export function editBookshelf(
  state: BookshelfState,
  change: (shelf: Bookshelf) => Bookshelf,
  store: BookshelfStore = deviceStore,
): BookshelfState {
  const base = (state.saved ? loadBookshelf(store) : null) ?? state.shelf;
  const shelf = change(base);
  return { shelf, saved: saveBookshelf(shelf, store) };
}
