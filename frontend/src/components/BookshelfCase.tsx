import type { CSSProperties } from 'react';
import { spineLook } from '../domain/bookSpine';
import { WALLS, shelvesByYear, tally } from '../domain/bookshelf';
import type { Bookshelf, ShelvedBook } from '../domain/bookshelf';

/**
 * 책장 판. <b>도트는 이 안에만 씁니다.</b> 제목과 집계와 벽 색상 고르개는 여느 화면과 같습니다.
 *
 * <p>줄을 나누는 것은 CSS 입니다. 책등이 `flex-wrap` 으로 흐르고 선반 판이 240px 마다
 * 되풀이되는 배경이라, 폭이 바뀌어도 여기서 계산할 것이 없습니다.
 */
export function BookshelfCase({
  shelf,
  pickedId,
  onPick,
  onWall,
  onAdd,
}: {
  shelf: Bookshelf;
  pickedId: string | null;
  onPick: (id: string) => void;
  onWall: (color: string) => void;
  /** 올해 선반 끝의 빈자리를 눌렀을 때. */
  onAdd: () => void;
}) {
  const thisYear = new Date().getFullYear();
  const shelves = shelvesByYear(shelf.books, thisYear);
  /** 화분은 올해가 아닌 선반 가운데 맨 위의 것 끝에 하나만 놓입니다. */
  const plantYear = shelves.find(({ year }) => year !== thisYear)?.year;

  return (
    <section aria-labelledby="bookcase-title">
      <header className="bookcase-head">
        <div>
          <h2 id="bookcase-title" className="bookshelf__title">
            내 책장
          </h2>
          <p className="bookcase-head__tally">{tally(shelf.books, thisYear)}</p>
        </div>
        <div className="walls" role="group" aria-label="벽 색상">
          <span className="walls__label" aria-hidden>
            벽 색상
          </span>
          {WALLS.map(({ color, name }) => (
            <button
              key={color}
              type="button"
              className="walls__pick"
              style={{ background: color }}
              aria-label={name}
              aria-pressed={shelf.wall === color}
              onClick={() => onWall(color)}
            />
          ))}
        </div>
      </header>

      <div className="bookcase" style={{ backgroundColor: shelf.wall }}>
        {shelves.map(({ year, books, plate }) => (
          <div key={year} className="bookcase__shelf" role="group" aria-label={plate}>
            <span className="bookcase__plate" aria-hidden>
              {plate}
            </span>
            {books.map((book) => (
              <Spine
                key={book.id}
                book={book}
                picked={book.id === pickedId}
                onPick={() => onPick(book.id)}
              />
            ))}
            {year === thisYear && (
              <button type="button" className="bookcase__room" aria-label="읽은 책 꽂기" onClick={onAdd}>
                <svg aria-hidden width="14" height="14" viewBox="0 0 7 7" shapeRendering="crispEdges">
                  <path fill="currentColor" d="M3 0h1v7H3zM0 3h7v1H0z" />
                </svg>
              </button>
            )}
            {year === plantYear && <Plant />}
          </div>
        ))}
      </div>
    </section>
  );
}

function Spine({
  book,
  picked,
  onPick,
}: {
  book: ShelvedBook;
  picked: boolean;
  onPick: () => void;
}) {
  const look = spineLook(book.id, book.title);
  const style = {
    '--spine': look.background,
    '--ink': look.ink,
    '--room': `${look.textRoom}px`,
    width: look.width,
    height: look.height,
    // 책이 서는 184 에서 책의 높이를 뺀 만큼 내려야 아래가 선반에 맞습니다.
    marginTop: 184 - look.height,
  } as CSSProperties;
  return (
    <button
      type="button"
      className={`spine spine--${look.shape}`}
      style={style}
      // 책등에는 잘린 제목이 적힐 수 있으므로 읽어 주는 이름은 늘 온전한 제목입니다.
      aria-label={`${book.title}, ${book.readOn} 에 읽음`}
      aria-pressed={picked}
      onClick={onPick}
    >
      <span className="spine__title">{look.text}</span>
      {picked && <span className="spine__mark" aria-hidden />}
    </button>
  );
}

function Plant() {
  return (
    <svg
      className="bookcase__plant"
      aria-hidden
      width="44"
      height="52"
      viewBox="0 0 11 13"
      shapeRendering="crispEdges"
    >
      <path fill="#7fae5a" d="M4 0h2v3H4zM5 3h1v1H5z" />
      <path fill="#4f7a3a" d="M2 3h3v2H2zM1 2h2v1H1zM3 5h2v1H3zM7 6h3v1H7zM6 7h2v1H6z" />
      <path fill="#6a9a4a" d="M6 2h3v2H6zM8 1h2v1H8zM6 4h2v1H6zM1 6h3v1H1zM3 7h2v1H3z" />
      <path fill="#2f5d2a" d="M5 4h1v5H5z" />
      <path fill="#c8553d" d="M2 9h7v1H2z" />
      <path fill="#b5452f" d="M3 10h4v3H3z" />
      <path fill="#8f3a28" d="M7 10h1v3H7z" />
    </svg>
  );
}
