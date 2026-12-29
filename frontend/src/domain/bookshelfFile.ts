import type { WorkResult } from '../api';
import { findSame, isRealDate, localDate } from './bookshelf';
import type { Bookshelf, ShelvedBook } from './bookshelf';

/**
 * 기록 한 건의 검사와, 책장을 파일로 내보내고 가져오는 일.
 *
 * <p><b>검사는 {@link cleanBook} 한 곳입니다.</b> 새로 꽂는 책, 기기에 저장된 것, 가져온 파일이
 * 모두 이것을 지납니다. 갈라 두면 꽂을 때는 받아 준 것을 다음에 열 때 버리게 됩니다.
 */

/** 가져온 뒤의 책장이 넘을 수 없는 권수. 기기에 저장할 수 있는 크기(약 5MB)를 보고 잡았습니다. */
export const MAX_BOOKS = 5000;

const ISBN13 = /^\d{13}$/;

function clip(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (text === '') return null;
  // 글자 단위로 자릅니다. `slice` 는 이모지 같은 글자를 반으로 가릅니다.
  return text.length <= max ? text : [...text].slice(0, max).join('');
}

function coverOf(value: unknown): string | null {
  return typeof value === 'string' && value.length <= 1000 && /^https?:\/\//i.test(value)
    ? value
    : null;
}

/** 믿을 수 없는 값에서 기록 한 건을 꺼냅니다. 받을 수 없으면 `null` 입니다. */
export function cleanBook(value: unknown): ShelvedBook | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;
  const title = clip(raw.title, 300);
  if (typeof raw.id !== 'string' || !ISBN13.test(raw.id)) return null;
  if (title === null || !isRealDate(raw.readOn)) return null;

  const isbns = (Array.isArray(raw.isbn13List) ? raw.isbn13List : []).filter(
    (isbn): isbn is string => typeof isbn === 'string' && ISBN13.test(isbn),
  );
  const added = typeof raw.addedAt === 'string' ? Date.parse(raw.addedAt) : NaN;
  return {
    id: raw.id,
    title,
    author: clip(raw.author, 300),
    publisher: clip(raw.publisher, 100),
    coverUrl: coverOf(raw.coverUrl),
    isbn13List: [...new Set([raw.id, ...isbns])].slice(0, 100),
    editionLabels: (Array.isArray(raw.editionLabels) ? raw.editionLabels : [])
      .map((label) => clip(label, 60))
      .filter((label): label is string => label !== null)
      .slice(0, 20),
    foundBy: clip(raw.foundBy, 200),
    readOn: raw.readOn,
    addedAt: new Date(Number.isNaN(added) ? Date.parse(`${raw.readOn}T00:00:00Z`) : added).toISOString(),
  };
}

/** 검색 결과 한 건을 오늘 읽은 책으로. ISBN 을 모르는 책은 기억할 열쇠가 없어 `null` 입니다. */
export function bookFromWork(work: WorkResult, foundBy: string, now: Date): ShelvedBook | null {
  return cleanBook({
    ...work,
    id: work.isbn13List[0],
    foundBy,
    readOn: localDate(now),
    addedAt: now.toISOString(),
  });
}

export function exportText(shelf: Bookshelf, now: Date): string {
  return JSON.stringify(
    {
      app: 'where-is-my-book',
      kind: 'bookshelf',
      v: 1,
      exportedAt: now.toISOString(),
      wall: shelf.wall,
      books: shelf.books,
    },
    null,
    2,
  );
}

export function exportName(now: Date): string {
  return `wimb-bookshelf-${localDate(now)}.json`;
}

export type ImportResult = {
  shelf: Bookshelf;
  added: number;
  /** 이미 있어서 그대로 둔 권수. */
  kept: number;
  unreadable: number;
  /** 책장이 가득 차서 못 가져온 권수. */
  overflow: number;
};

/**
 * 내보낸 파일의 책 가운데 <b>지금 책장에 없는 것만</b> 더합니다. 이미 있는 책의 읽은 날과 벽
 * 색상은 지금 것을 둡니다. 우리 파일이 아니면 `null` 입니다.
 */
export function importInto(shelf: Bookshelf, text: string): ImportResult | null {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof file !== 'object' || file === null) return null;
  const { kind, v, books } = file as Record<string, unknown>;
  if (kind !== 'bookshelf' || v !== 1 || !Array.isArray(books)) return null;

  const result = { added: 0, kept: 0, unreadable: 0, overflow: 0 };
  const next = [...shelf.books];
  for (const raw of books) {
    const book = cleanBook(raw);
    if (book === null) result.unreadable += 1;
    else if (findSame(next, book.isbn13List)) result.kept += 1;
    else if (next.length >= MAX_BOOKS) result.overflow += 1;
    else {
      next.push(book);
      result.added += 1;
    }
  }
  return { ...result, shelf: { ...shelf, books: next } };
}

export function importMessage(result: Omit<ImportResult, 'shelf'>): string {
  return [
    result.added > 0 ? `${result.added}권을 가져왔습니다.` : '새로 가져온 책이 없습니다.',
    result.kept > 0 && `이미 있던 ${result.kept}권은 그대로 두었습니다.`,
    result.unreadable > 0 && `읽을 수 없는 ${result.unreadable}건은 뺐습니다.`,
    result.overflow > 0 && `책장이 가득 차서 ${result.overflow}권은 가져오지 못했습니다.`,
  ]
    .filter(Boolean)
    .join(' ');
}
