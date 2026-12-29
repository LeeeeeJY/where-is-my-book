import { useEffect, useRef, useState } from 'react';
import { changeReadOn, shelve, takeOut } from '../domain/bookshelf';
import type { Bookshelf as BookshelfData, ShelvedBook } from '../domain/bookshelf';
import { BookshelfAdd } from './BookshelfAdd';
import { BookshelfCase } from './BookshelfCase';
import { BookshelfKeep } from './BookshelfKeep';
import { BookshelfOut } from './BookshelfOut';
import { keepFocus } from './keepFocus';

/** 꺼내 든 책이거나, 방금 뺀 책이거나, 아무것도 없거나. 셋은 한자리에 서므로 함께 있지 않습니다. */
type Held = { kind: 'none' } | { kind: 'picked'; id: string } | { kind: 'removed'; book: ShelvedBook };

/**
 * 「내 책장」. 읽은 책을 찾아 읽은 해마다 놓인 선반에 꽂습니다.
 *
 * <p><b>이 화면이 API 를 부르는 것은 「찾기」 하나뿐입니다.</b> 기록은 이 기기에 적어 둔 것만
 * 읽습니다(표지 그림은 정보나루가 알려 준 자리에서 옵니다). 도트 그림과 도트 글꼴은 책장 판(`BookshelfCase`) 안에만 씁니다.
 */
export function Bookshelf({
  shelf,
  saved,
  onEdit,
  onFindLibraries,
}: {
  shelf: BookshelfData;
  /** 마지막으로 고친 것이 이 기기에 적혔는지. */
  saved: boolean;
  onEdit: (change: (shelf: BookshelfData) => BookshelfData) => void;
  onFindLibraries: (title: string) => void;
}) {
  const [held, setHeld] = useState<Held>({ kind: 'none' });
  const search = useRef<HTMLInputElement>(null);
  const picked =
    held.kind === 'picked' ? shelf.books.find((book) => book.id === held.id) : undefined;

  const main = useRef<HTMLDivElement>(null);
  const focusPicked = () =>
    keepFocus(main.current?.querySelector<HTMLElement>('.spine[aria-pressed="true"]') ?? null);
  // 뺀 책을 되돌리면 누른 단추가 사라지므로 되살아난 책으로 초점을 옮깁니다.
  useEffect(focusPicked, [picked?.id]);

  function close() {
    main.current
      ?.querySelector<HTMLElement>('.spine[aria-pressed="true"]')
      ?.focus({ preventScroll: true });
    setHeld({ kind: 'none' });
  }

  function add(book: ShelvedBook) {
    onEdit((now) => shelve(now, book));
    setHeld({ kind: 'picked', id: book.id });
  }

  function remove(book: ShelvedBook) {
    onEdit((now) => takeOut(now, book.id));
    setHeld({ kind: 'removed', book });
  }

  return (
    <div className="bookshelf">
      <div className="bookshelf__side">
        <BookshelfAdd ref={search} books={shelf.books} onAdd={add} onUndo={remove} />
        {picked && (
          <BookshelfOut
            // 책이 바뀌면 새로 그립니다. 앞 책의 표지 실패와 적던 날짜가 남으면 안 됩니다.
            key={picked.id}
            book={picked}
            onReadOn={(readOn) => onEdit((now) => changeReadOn(now, picked.id, readOn))}
            onFindLibraries={() => onFindLibraries(picked.foundBy ?? picked.title)}
            onRemove={() => remove(picked)}
            onClose={close}
          />
        )}
        {held.kind === 'removed' && (
          <p className="outbook outbook--removed" role="status">
            「{held.book.title}」 한 권을 책장에서 뺐습니다.{' '}
            <button
              ref={keepFocus}
              type="button"
              className="link-button"
              onClick={() => add(held.book)}
            >
              되돌리기
            </button>
          </p>
        )}
      </div>

      <div className="bookshelf__main" ref={main}>
        {!saved && (
          <div className="banner banner--warn" role="alert">
            이 브라우저에는 책장을 저장할 수 없습니다. 창을 닫으면 지금 꽂은 책이 사라집니다.
            파일로 내보내 두세요.
          </div>
        )}
        <BookshelfCase
          shelf={shelf}
          pickedId={picked?.id ?? null}
          onPick={(id) => setHeld({ kind: 'picked', id })}
          onWall={(wall) => onEdit((now) => ({ ...now, wall }))}
          onAdd={() => search.current?.focus()}
        />
        <BookshelfKeep shelf={shelf} onEdit={onEdit} />
      </div>
    </div>
  );
}
