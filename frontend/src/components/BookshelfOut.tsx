import { useState } from 'react';
import { spineLook } from '../domain/bookSpine';
import { EARLIEST_READ_ON, canReadOn, localDate } from '../domain/bookshelf';
import type { ShelvedBook } from '../domain/bookshelf';
import { editionLine } from '../domain/editionLabels';

/**
 * 꺼낸 책. 고른 책이 있을 때만 나옵니다.
 *
 * <p><b>눈에 보이는 자리에 있어야 합니다.</b> 책장이 길면 책등을 눌러도 카드가 화면 밖에 있을
 * 수 있어서, 넓은 화면에서는 왼쪽 칸째 붙여 두고 좁은 화면에서는 아래쪽에 붙여 둡니다
 * (`styles.css` 의 `.bookshelf__side`, `.outbook`). 아래쪽에 붙은 카드가 누른 책을 가리면
 * `Bookshelf` 가 가려진 만큼 화면을 올립니다(`domain/pickedInView.ts`).
 */
export function BookshelfOut({
  book,
  onReadOn,
  onFindLibraries,
  onRemove,
  onClose,
}: {
  book: ShelvedBook;
  onReadOn: (readOn: string) => void;
  onFindLibraries: () => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const today = localDate(new Date());
  /** 날짜 칸에 적는 중인 값. 저장된 값과 따로 들어야 연도를 치는 도중의 값이 지워지지 않습니다. */
  const [draft, setDraft] = useState(book.readOn);
  const [coverFailed, setCoverFailed] = useState(false);
  const editions = editionLine(book.editionLabels);

  return (
    <section className="outbook" aria-labelledby="outbook-title">
      <div className="outbook__head">
        <h2 id="outbook-title">꺼낸 책</h2>
        <button type="button" className="chip chip--sm" onClick={onClose}>
          닫기
        </button>
      </div>
      <div className="outbook__book">
        {/* 표지가 오기 전과 열리지 않을 때 비치는 색이 책등 색입니다. */}
        <div
          className="outbook__cover"
          style={{ background: spineLook(book.id, book.title).background }}
          aria-hidden
        >
          {book.coverUrl && !coverFailed && (
            <img src={book.coverUrl} alt="" onError={() => setCoverFailed(true)} />
          )}
        </div>
        <div className="outbook__body">
          <p className="outbook__name">{book.title}</p>
          {book.author && <p className="outbook__meta">{book.author}</p>}
          {book.publisher && <p className="outbook__meta">{book.publisher}</p>}
          {editions && <p className="outbook__meta">{editions}</p>}
        </div>
      </div>
      <label className="outbook__when">
        <span className="muted">읽은 날</span>
        <input
          type="date"
          value={draft}
          min={EARLIEST_READ_ON}
          max={today}
          onChange={(e) => {
            setDraft(e.target.value);
            if (canReadOn(e.target.value, today)) onReadOn(e.target.value);
          }}
          // 비우거나 받을 수 없는 날짜를 적은 채 떠나면 저장된 날로 되돌립니다.
          onBlur={() => setDraft(book.readOn)}
        />
      </label>
      <div className="chips">
        <button type="button" className="chip" onClick={onFindLibraries}>
          어느 도서관에 있는지 찾기
        </button>
        <button type="button" className="chip" onClick={onRemove}>
          책장에서 빼기
        </button>
      </div>
    </section>
  );
}
