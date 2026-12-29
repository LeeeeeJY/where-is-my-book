import { describe, expect, it } from 'vitest';
import {
  EMPTY_BOOKSHELF,
  canReadOn,
  changeReadOn,
  findSame,
  isRealDate,
  localDate,
  shelve,
  shelvesByYear,
  takeOut,
  tally,
} from '../bookshelf';
import type { ShelvedBook } from '../bookshelf';

function book(id: string, readOn: string, more: Partial<ShelvedBook> = {}): ShelvedBook {
  return {
    id,
    title: `책 ${id}`,
    author: null,
    publisher: null,
    coverUrl: null,
    isbn13List: [id],
    editionLabels: [],
    foundBy: null,
    readOn,
    addedAt: `${readOn}T00:00:00.000Z`,
    ...more,
  };
}
const A = '9788983711892';
const B = '9788937460449';
const C = '9788932917245';

describe('책장 계산', () => {
  it('꽂은 책이 책장에 있고, 받은 책장은 고치지 않는다', () => {
    const next = shelve(EMPTY_BOOKSHELF, book(A, '2026-11-02'));
    expect(next.books.map((b) => b.id)).toEqual([A]);
    expect(EMPTY_BOOKSHELF.books).toEqual([]);
  });

  it('ISBN 이 하나라도 겹치면 같은 책이라 다시 꽂히지 않는다', () => {
    // 같은 책을 다시 찾으면 묶음이 달라져 대표 ISBN 이 바뀔 수 있습니다.
    const shelf = shelve(EMPTY_BOOKSHELF, book(A, '2026-11-02', { isbn13List: [A, B] }));
    expect(findSame(shelf.books, [C, B])?.id).toBe(A);
    expect(shelve(shelf, book(C, '2026-12-01', { isbn13List: [C, B] }))).toBe(shelf);
    expect(findSame(shelf.books, [C])).toBeUndefined();
  });

  it('빼고 되살리면 읽은 날까지 그대로 돌아온다', () => {
    const one = book(A, '2025-03-02');
    const shelf = shelve(shelve(EMPTY_BOOKSHELF, one), book(B, '2026-01-01'));
    const without = takeOut(shelf, A);
    expect(without.books.map((b) => b.id)).toEqual([B]);
    const back = shelve(without, one);
    expect(shelvesByYear(back.books, 2026)).toEqual(shelvesByYear(shelf.books, 2026));
  });

  it('읽은 날을 고치면 다른 해의 선반으로 옮겨 간다', () => {
    const shelf = changeReadOn(shelve(EMPTY_BOOKSHELF, book(A, '2026-11-02')), A, '2025-11-02');
    expect(shelvesByYear(shelf.books, 2026).map((s) => [s.year, s.plate])).toEqual([
      [2026, '2026년'],
      [2025, '2025년 1권'],
    ]);
  });

  it('올해는 비어 있어도 있고, 책이 없는 해는 없고, 새 해가 위다', () => {
    const books = [book(A, '2023-01-01'), book(B, '2025-01-01')];
    expect(shelvesByYear(books, 2026).map((s) => s.year)).toEqual([2026, 2025, 2023]);
    expect(shelvesByYear([], 2026).map((s) => s.year)).toEqual([2026]);
  });

  it('한 선반에서는 읽은 날이 이른 책이 왼쪽이고, 같은 날이면 먼저 꽂은 책이 왼쪽이다', () => {
    const books = [
      book(A, '2026-05-02', { addedAt: '2026-05-02T09:00:00.000Z' }),
      book(B, '2026-05-02', { addedAt: '2026-05-02T08:00:00.000Z' }),
      book(C, '2026-01-09'),
    ];
    expect(shelvesByYear(books, 2026)[0].books.map((b) => b.id)).toEqual([C, B, A]);
  });

  it('집계 문구', () => {
    expect(tally([], 2026)).toBe('아직 꽂은 책이 없습니다. 읽은 책을 찾아서 첫 권을 꽂아 보세요.');
    expect(tally([book(A, '2026-01-01'), book(B, '2025-01-01')], 2026)).toBe(
      '올해 1권, 모두 2권을 꽂았습니다.',
    );
  });
});

describe('읽은 날', () => {
  it('오늘은 그 기기의 날짜다', () => {
    expect(localDate(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
  });

  it('실제로 있는 날짜만 날짜로 본다', () => {
    expect(isRealDate('2024-02-29')).toBe(true);
    for (const bad of ['2026-02-29', '2026-13-01', '2026-1-1', '', '2026-01-01T00:00', 20260101]) {
      expect(isRealDate(bad), String(bad)).toBe(false);
    }
  });

  it('연도를 치는 동안의 값과 오늘보다 뒤는 읽은 날로 받지 않는다', () => {
    // 날짜 칸에 2025 를 글자로 치면 0002, 0020, 0202 가 차례로 옵니다. 받으면 그때마다
    // 책이 2년, 20년, 202년의 선반으로 옮겨 다닙니다.
    for (const bad of ['0002-11-02', '0020-11-02', '0202-11-02', '2026-12-30', '']) {
      expect(canReadOn(bad, '2026-12-29'), bad).toBe(false);
    }
    expect(canReadOn('2025-11-02', '2026-12-29')).toBe(true);
    expect(canReadOn('2026-12-29', '2026-12-29')).toBe(true);
  });
});
