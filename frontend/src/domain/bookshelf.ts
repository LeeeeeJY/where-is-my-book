/**
 * 「내 책장」의 계산. 저장도 화면도 모르는 순수 함수만 둡니다.
 *
 * <p><b>기록의 열쇠는 ISBN 입니다.</b> 검색 결과의 `workId` 는 서버가 검색할 때마다 새로
 * 매기고 다시 뜨면 1부터 세므로 여기에 쓸 수 없습니다.
 */

/** 책장에 꽂힌 책 한 권. 항목을 늘리면 `bookshelfFile.ts` 의 검사도 함께 고치세요. */
export type ShelvedBook = {
  /** 대표 ISBN(13자리). 꽂을 때 그 저작의 첫 ISBN 이고, 책등의 생김새가 여기서 나옵니다. */
  id: string;
  /** 꽂을 때의 표제. 권차가 붙은 그대로입니다. */
  title: string;
  author: string | null;
  publisher: string | null;
  coverUrl: string | null;
  /** 꽂을 때 그 저작에 묶여 있던 ISBN 전부. 같은 책인지를 이것으로 봅니다. */
  isbn13List: string[];
  editionLabels: string[];
  /** 이 책을 찾았던 검색어. 「어느 도서관에 있는지 찾기」가 이것으로 다시 찾습니다. */
  foundBy: string | null;
  /** 읽은 날. `YYYY-MM-DD` 이고 그 기기의 날짜입니다. */
  readOn: string;
  /** 꽂은 시각(ISO). 같은 날 읽은 책의 차례를 정합니다. */
  addedAt: string;
};

export type Bookshelf = {
  /** 고른 벽 색상. {@link WALLS} 가운데 하나입니다. */
  wall: string;
  books: ShelvedBook[];
};

export const WALLS = [
  { color: '#b5d3c9', name: '민트색' },
  { color: '#e4e4de', name: '흰색' },
  { color: '#dba9b2', name: '분홍색' },
  { color: '#a9bfd8', name: '파란색' },
  { color: '#c0b5de', name: '보라색' },
  { color: '#b79a7c', name: '갈색' },
] as const;

export const EMPTY_BOOKSHELF: Bookshelf = { wall: WALLS[0].color, books: [] };

/**
 * 같은 책이 이미 있으면 그 책. <b>「같은 책인가」는 이 함수 한 곳에서만 정합니다.</b>
 *
 * <p>ISBN 이 하나라도 겹치면 같은 책입니다. 대표 ISBN 만 견주면 안 됩니다. 서버의 묶음이
 * 검색 결과에 따라 정해져서, 같은 책을 다시 찾았을 때 첫 ISBN 이 달라질 수 있습니다.
 */
export function findSame(
  books: readonly ShelvedBook[],
  isbn13List: readonly string[],
): ShelvedBook | undefined {
  return books.find((book) => book.isbn13List.some((isbn) => isbn13List.includes(isbn)));
}

/** 책을 꽂습니다. 같은 책이 있으면 받은 책장을 그대로 돌려줍니다. */
export function shelve(shelf: Bookshelf, book: ShelvedBook): Bookshelf {
  if (findSame(shelf.books, book.isbn13List)) return shelf;
  return { ...shelf, books: [...shelf.books, book] };
}

export function takeOut(shelf: Bookshelf, id: string): Bookshelf {
  return { ...shelf, books: shelf.books.filter((book) => book.id !== id) };
}

export function changeReadOn(shelf: Bookshelf, id: string, readOn: string): Bookshelf {
  return {
    ...shelf,
    books: shelf.books.map((book) => (book.id === id ? { ...book, readOn } : book)),
  };
}

/** 그 기기의 날짜를 `YYYY-MM-DD` 로. `toISOString` 은 UTC 라 한국의 아침이 어제가 됩니다. */
export function localDate(now: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${String(now.getFullYear()).padStart(4, '0')}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** 실제로 있는 날짜인지. 2월 30일처럼 모양만 맞는 것을 거릅니다. */
export function isRealDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
}

/** 날짜 칸에서 고를 수 있는 가장 이른 날. */
export const EARLIEST_READ_ON = '1900-01-01';

/**
 * 날짜 칸의 값을 읽은 날로 받아도 되는지.
 *
 * <p><b>이른 쪽에도 끝이 있어야 합니다.</b> 연도 칸에 2025 를 글자로 치면 브라우저가 0002,
 * 0020, 0202 를 차례로 알려 옵니다. 고치는 즉시 저장하므로, 받아들이면 치는 동안 책이
 * 2년과 20년과 202년의 선반으로 옮겨 다닙니다.
 */
export function canReadOn(value: string, today: string): boolean {
  return isRealDate(value) && value >= EARLIEST_READ_ON && value <= today;
}

export type YearShelf = { year: number; books: ShelvedBook[]; /** 선반의 이름표. */ plate: string };

const yearOf = (book: ShelvedBook) => Number(book.readOn.slice(0, 4));

/**
 * 읽은 해마다 선반 하나. 새 해가 위이고, <b>올해는 비어 있어도 있습니다.</b> 책이 없는 다른
 * 해의 선반은 만들지 않습니다.
 */
export function shelvesByYear(books: readonly ShelvedBook[], thisYear: number): YearShelf[] {
  const byYear = new Map<number, ShelvedBook[]>([[thisYear, []]]);
  for (const book of books) {
    const year = yearOf(book);
    byYear.set(year, [...(byYear.get(year) ?? []), book]);
  }
  const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  return [...byYear.entries()]
    .sort(([a], [b]) => b - a)
    .map(([year, list]) => ({
      year,
      books: list.sort((a, b) => order(a.readOn, b.readOn) || order(a.addedAt, b.addedAt)),
      plate: list.length > 0 ? `${year}년 ${list.length}권` : `${year}년`,
    }));
}

/** 책장 제목 아래의 집계 한 줄. */
export function tally(books: readonly ShelvedBook[], thisYear: number): string {
  if (books.length === 0) {
    return '아직 꽂은 책이 없습니다. 읽은 책을 찾아서 첫 권을 꽂아 보세요.';
  }
  const now = books.filter((book) => yearOf(book) === thisYear).length;
  return `올해 ${now}권, 모두 ${books.length}권을 꽂았습니다.`;
}
