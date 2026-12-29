import { describe, expect, it } from 'vitest';
import type { WorkResult } from '../../api';
import { shelve } from '../bookshelf';
import type { Bookshelf } from '../bookshelf';
import {
  MAX_BOOKS,
  bookFromWork,
  cleanBook,
  exportName,
  exportText,
  importInto,
  importMessage,
} from '../bookshelfFile';

const NOW = new Date(2026, 11, 29, 14, 12);
const work = (isbn13List: string[], title: string): WorkResult => ({
  workId: 1,
  title,
  author: '칼 세이건 지음 ; 홍승수 옮김',
  publisher: '사이언스북스',
  coverUrl: 'http://image.example/cover.jpg',
  detailUrl: 'https://example.com/1',
  isbn13List,
  editionLabels: ['특별판'],
  loanCount: 3,
});
const empty: Bookshelf = { wall: '#a9bfd8', books: [] };
const cosmos = bookFromWork(work(['9788983711892', '9788983711540'], '코스모스'), '코스모스', NOW)!;
const demian = bookFromWork(work(['9788937460449'], '데미안'), '데미안', NOW)!;
const full = shelve(shelve(empty, cosmos), demian);
const file = (books: unknown[], more = {}) =>
  JSON.stringify({ app: 'where-is-my-book', kind: 'bookshelf', v: 1, books, ...more });

describe('검색 결과를 기록으로', () => {
  it('대표 ISBN 은 목록의 첫 값이고 읽은 날은 오늘이다', () => {
    expect(cosmos).toMatchObject({
      id: '9788983711892',
      readOn: '2026-12-29',
      foundBy: '코스모스',
      editionLabels: ['특별판'],
      addedAt: NOW.toISOString(),
    });
  });

  it('다시 매겨지는 번호와 쓰지 않는 값은 담지 않는다', () => {
    for (const key of ['workId', 'detailUrl', 'loanCount']) expect(cosmos).not.toHaveProperty(key);
  });

  it('ISBN 을 모르는 책은 기록할 수 없다', () => {
    expect(bookFromWork(work([], '코스모스'), '', NOW)).toBeNull();
  });
});

describe('내보내기와 가져오기', () => {
  it('파일 이름은 그날 날짜다', () => {
    expect(exportName(NOW)).toBe('wimb-bookshelf-2026-12-29.json');
  });

  it('내보낸 것을 빈 책장에 가져오면 같은 책들이 되고 벽 색상은 지금 것이다', () => {
    const result = importInto({ wall: '#b5d3c9', books: [] }, exportText(full, NOW))!;
    expect(result.shelf.books).toEqual(full.books);
    expect(result.shelf.wall).toBe('#b5d3c9');
    expect(importMessage(result)).toBe('2권을 가져왔습니다.');
  });

  it('깨진 파일과 남의 파일은 읽지 않는다', () => {
    for (const bad of [
      '',
      '{',
      'null',
      '[]',
      file([], { kind: 'playlist' }),
      file([], { v: 2 }),
      JSON.stringify({ kind: 'bookshelf', v: 1 }),
    ]) {
      expect(importInto(full, bad), bad).toBeNull();
    }
  });

  it('이미 있는 책은 덮어쓰지 않고, 파일 안에서 겹친 책도 한 번만 꽂는다', () => {
    const other = { ...cosmos, id: '9788983711540', isbn13List: ['9788983711540'], readOn: '2020-01-01' };
    const result = importInto(shelve(empty, cosmos), file([other, demian, demian]))!;
    expect(result).toMatchObject({ added: 1, kept: 2, unreadable: 0 });
    expect(result.shelf.books[0].readOn).toBe('2026-12-29');
    expect(importMessage(result)).toBe('1권을 가져왔습니다. 이미 있던 2권은 그대로 두었습니다.');
  });

  it('나쁜 기록은 그 건만 빼고 몇 건인지 말한다', () => {
    const result = importInto(
      empty,
      file([
        cosmos,
        { ...demian, readOn: '2026-02-30' },
        { ...demian, id: '893746044' },
        { ...demian, title: 7 },
        null,
      ]),
    )!;
    expect(result).toMatchObject({ added: 1, unreadable: 4 });
    expect(importMessage(result)).toBe('1권을 가져왔습니다. 읽을 수 없는 4건은 뺐습니다.');
  });

  it('새로 가져온 책이 없으면 그렇게 말한다', () => {
    expect(importMessage(importInto(full, exportText(full, NOW))!)).toBe(
      '새로 가져온 책이 없습니다. 이미 있던 2권은 그대로 두었습니다.',
    );
  });

  it('책장이 가득 차면 못 가져온 권수를 말한다', () => {
    const many = Array.from({ length: MAX_BOOKS + 2 }, (_, i) => {
      const id = String(9780000000000 + i);
      return { id, title: `책 ${i}`, readOn: '2026-01-01', isbn13List: [id] };
    });
    const result = importInto(empty, file(many))!;
    expect(result).toMatchObject({ added: MAX_BOOKS, overflow: 2 });
    expect(importMessage(result)).toContain('책장이 가득 차서 2권은 가져오지 못했습니다.');
  });
});

describe('기록 한 건의 검사', () => {
  it('표지는 웹 주소만, ISBN 은 열세 자리만 받고 모르는 항목은 버린다', () => {
    const cleaned = cleanBook({
      ...cosmos,
      coverUrl: 'javascript:alert(1)',
      isbn13List: ['12', 9, '9788983711540'],
      memo: '몰래',
    })!;
    expect(cleaned.coverUrl).toBeNull();
    // 대표 ISBN 은 목록에 늘 들어 있어야 「같은 책인가」가 자기 자신을 알아봅니다.
    expect(cleaned.isbn13List).toEqual(['9788983711892', '9788983711540']);
    expect(cleaned).not.toHaveProperty('memo');
  });

  it('글자의 길이에 상한이 있다', () => {
    expect([...cleanBook({ ...cosmos, title: '가'.repeat(9000) })!.title]).toHaveLength(300);
  });

  it('빈 제목은 책등에 적을 것이 없어 받지 않는다', () => {
    expect(cleanBook({ ...cosmos, title: '  ' })).toBeNull();
  });

  it('검사한 것을 다시 검사해도 그대로다', () => {
    expect(cleanBook(cosmos)).toEqual(cosmos);
  });
});
