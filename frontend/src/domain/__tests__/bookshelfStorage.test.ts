import { describe, expect, it } from 'vitest';
import { shelve, takeOut } from '../bookshelf';
import { cleanBook } from '../bookshelfFile';
import { BOOKSHELF_KEY, editBookshelf, loadBookshelf, saveBookshelf } from '../bookshelfStorage';
import type { BookshelfStore } from '../bookshelfStorage';

const book = (id: string) => cleanBook({ id, title: `책 ${id}`, readOn: '2026-01-01' })!;
const A = book('9788983711892');
const B = book('9788937460449');
const C = book('9788932917245');
const ids = (shelf: { books: { id: string }[] }) => shelf.books.map((b) => b.id);

function memory(initial?: string): BookshelfStore & { value: string | null } {
  return {
    value: initial ?? null,
    getItem() {
      return this.value;
    },
    setItem(key, value) {
      expect(key).toBe(BOOKSHELF_KEY);
      this.value = value;
    },
  };
}
const blocked: BookshelfStore = {
  getItem() {
    throw new Error('SecurityError');
  },
  setItem() {
    throw new Error('QuotaExceededError');
  },
};
const empty = { wall: '#b5d3c9', books: [] };

describe('책장을 기기에 적기', () => {
  it('적은 것을 그대로 다시 읽는다', () => {
    const store = memory();
    const shelf = shelve({ wall: '#dba9b2', books: [] }, A);
    expect(saveBookshelf(shelf, store)).toBe(true);
    expect(JSON.parse(store.value!)).toMatchObject({ v: 1, wall: '#dba9b2' });
    expect(loadBookshelf(store)).toEqual(shelf);
  });

  it('없거나 모양이 틀린 값은 읽지 못한 것으로 답한다', () => {
    for (const bad of [undefined, '{', '[]', '{"v":1}', '{"v":9,"books":[]}']) {
      expect(loadBookshelf(memory(bad)), String(bad)).toBeNull();
    }
    expect(loadBookshelf(blocked)).toBeNull();
  });

  it('모양이 틀린 한 건과 모르는 벽 색상만 버린다', () => {
    const store = memory(JSON.stringify({ v: 1, wall: 'url(x)', books: [A, { id: 1 }] }));
    expect(loadBookshelf(store)).toEqual({ wall: '#b5d3c9', books: [A] });
  });

  it('적지 못하면 그렇다고 답하고, 고친 것은 화면에 남는다', () => {
    expect(saveBookshelf(empty, blocked)).toBe(false);
    const first = editBookshelf({ shelf: empty, saved: true }, (s) => shelve(s, A), blocked);
    expect(first.saved).toBe(false);
    const second = editBookshelf(first, (s) => shelve(s, B), blocked);
    expect(ids(second.shelf)).toEqual([A.id, B.id]);
  });

  it('적기만 실패하고 읽기는 되어도, 화면에만 있는 책을 옛 값으로 덮지 않는다', () => {
    const store = memory();
    saveBookshelf(shelve(empty, A), store);
    const full: BookshelfStore = { getItem: () => store.value, setItem: blocked.setItem };
    const first = editBookshelf({ shelf: shelve(empty, A), saved: true }, (s) => shelve(s, B), full);
    const second = editBookshelf(first, (s) => shelve(s, C), full);
    expect(ids(second.shelf)).toEqual([A.id, B.id, C.id]);
    // 공간이 다시 생기면 그동안의 것까지 적힙니다.
    const third = editBookshelf(second, (s) => takeOut(s, A.id), store);
    expect(third.saved).toBe(true);
    expect(ids(loadBookshelf(store)!)).toEqual([B.id, C.id]);
  });

  it('다른 창이 그사이 꽂은 책을 덮어쓰지 않는다', () => {
    const store = memory();
    saveBookshelf(shelve(shelve(empty, A), B), store);
    const next = editBookshelf({ shelf: shelve(empty, A), saved: true }, (s) => shelve(s, C), store);
    expect(ids(next.shelf)).toEqual([A.id, B.id, C.id]);
  });

  it('저장된 값이 그사이 통째로 사라졌으면 화면에 보이던 책장 위에 고친다', () => {
    const next = editBookshelf({ shelf: shelve(empty, A), saved: true }, (s) => shelve(s, B), memory());
    expect(ids(next.shelf)).toEqual([A.id, B.id]);
  });
});
