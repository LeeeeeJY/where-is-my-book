import { useState } from 'react';
import type { FormEvent, Ref } from 'react';
import { ApiUnavailable, searchBooks } from '../api';
import type { WorkResult } from '../api';
import { findSame } from '../domain/bookshelf';
import type { ShelvedBook } from '../domain/bookshelf';
import { bookFromWork } from '../domain/bookshelfFile';
import { isDailyLimit } from '../domain/dailyLimit';
import { editionLine } from '../domain/editionLabels';
import { keepFocus } from './keepFocus';

/** 한 번에 펴는 결과 수. 「더 보기」는 이미 받은 것을 펼 뿐 서버를 다시 부르지 않습니다. */
const PAGE = 5;

type State =
  | { kind: 'idle' }
  | { kind: 'searching' }
  | { kind: 'done'; foundBy: string; works: WorkResult[] }
  | { kind: 'limit' }
  | { kind: 'offline' }
  | { kind: 'refused'; reason: string };

/**
 * 읽은 책을 제목으로 찾아 꽂는 칸. 지금의 책 검색을 제목만 넣어 부르고, 소장은 묻지 않습니다.
 *
 * <p><b>하루 한도를 넘겨도 안내 페이지로 보내지 않습니다.</b> 한 권 검색과 여러 권 검색은
 * 검색이 전부라 떠나는 것이 맞지만, 여기서는 찾기만 안 될 뿐 책장은 그대로 쓸 수 있습니다.
 */
export function BookshelfAdd({
  ref,
  books,
  onAdd,
  onUndo,
}: {
  ref: Ref<HTMLInputElement>;
  books: readonly ShelvedBook[];
  onAdd: (book: ShelvedBook) => void;
  onUndo: (book: ShelvedBook) => void;
}) {
  const [title, setTitle] = useState('');
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [shown, setShown] = useState(PAGE);
  /** 이번 결과에서 꽂은 책의 대표 ISBN. 전부터 있던 책과 갈라 「되돌리기」를 냅니다. */
  const [justAdded, setJustAdded] = useState<ReadonlySet<string>>(new Set());

  async function find(event: FormEvent) {
    event.preventDefault();
    const foundBy = title.trim();
    if (foundBy === '') return;

    setState({ kind: 'searching' });
    setShown(PAGE);
    setJustAdded(new Set());
    try {
      const { works } = await searchBooks({ title: foundBy, author: '', publisher: '', isbn: '' }, []);
      setState({ kind: 'done', foundBy, works });
    } catch (error) {
      if (isDailyLimit(error)) setState({ kind: 'limit' });
      else if (error instanceof ApiUnavailable) setState({ kind: 'offline' });
      else setState({ kind: 'refused', reason: (error as Error).message });
    }
  }

  function add(work: WorkResult, foundBy: string) {
    const book = bookFromWork(work, foundBy, new Date());
    if (book === null) return;
    setJustAdded((before) => new Set(before).add(book.id));
    onAdd(book);
  }

  return (
    <section className="addbook" aria-labelledby="addbook-title">
      <h2 id="addbook-title" className="bookshelf__title">
        읽은 책 꽂기
      </h2>
      <form className="search-bar" role="search" onSubmit={find}>
        <input
          ref={ref}
          className="text-input"
          type="search"
          value={title}
          placeholder="읽은 책의 제목"
          aria-label="읽은 책의 제목"
          onChange={(e) => setTitle(e.target.value)}
        />
        <button className="button" type="submit" disabled={state.kind === 'searching'}>
          찾기
        </button>
      </form>

      {/* 결과가 없거나 실패한 것도 소리 내어 알립니다. 목록 자체는 길어서 넣지 않습니다. */}
      <div role="status">
        <Notice state={state} />
      </div>

      {state.kind === 'done' && state.works.length > 0 && (
        <>
          <ul className="addbook__list">
            {state.works.slice(0, shown).map((work) => (
              <Hit
                key={work.workId}
                work={work}
                shelved={findSame(books, work.isbn13List)}
                justAdded={justAdded}
                onAdd={() => add(work, state.foundBy)}
                onUndo={onUndo}
              />
            ))}
          </ul>
          {shown < state.works.length && (
            <button type="button" className="chip" onClick={() => setShown(shown + PAGE)}>
              더 보기
            </button>
          )}
          <p className="bookshelf__note">
            읽은 날은 오늘로 적어 둡니다. 꺼낸 책에서 고칠 수 있습니다.
          </p>
        </>
      )}
    </section>
  );
}

/**
 * 결과가 아닌 상태. <b>0건만 중립 상자이고 나머지는 노랑입니다.</b> 0건은 물어봤고 답이
 * 「없다」인 것이고, 노랑은 물어보지 못한 것입니다. 실패가 「그런 책이 없다」로 읽히면 안 됩니다.
 */
function Notice({ state }: { state: State }) {
  switch (state.kind) {
    case 'searching':
      return <p className="muted">책을 찾고 있습니다.</p>;
    case 'done':
      return state.works.length > 0 ? null : (
        <div className="banner banner--info">
          <strong>찾은 책이 없습니다.</strong> 제목의 첫 어절만 넣거나 부제를 빼고 다시 찾아
          보세요.
        </div>
      );
    case 'limit':
      return (
        <div className="banner banner--warn">
          <strong>오늘은 책을 찾을 수 없습니다.</strong> 정보나루에서 하루에 받아 올 수 있는
          만큼을 다 썼습니다. 내일 다시 찾을 수 있고, 꽂아 둔 책장은 그대로 볼 수 있습니다.
        </div>
      );
    case 'offline':
      return (
        <div className="banner banner--warn">
          <strong>검색 서버에 연결하지 못했습니다.</strong> 잠시 뒤에 다시 찾아 주세요. 꽂아 둔
          책장은 그대로 볼 수 있습니다.
        </div>
      );
    case 'refused':
      return <div className="banner banner--warn">{state.reason}</div>;
    default:
      return null;
  }
}

function Hit({
  work,
  shelved,
  justAdded,
  onAdd,
  onUndo,
}: {
  work: WorkResult;
  /** 책장에 이미 있는 같은 책. */
  shelved: ShelvedBook | undefined;
  justAdded: ReadonlySet<string>;
  onAdd: () => void;
  onUndo: (book: ShelvedBook) => void;
}) {
  const editions = editionLine(work.editionLabels);
  return (
    <li className="addbook__hit">
      {work.coverUrl ? (
        <img
          className="addbook__cover"
          src={work.coverUrl}
          alt=""
          loading="lazy"
          // 자리는 남기고 감춥니다. 빼면 본문이 표지 칸으로 밀려 들어갑니다(BookSearch 와 같습니다).
          onError={(e) => {
            e.currentTarget.style.visibility = 'hidden';
          }}
        />
      ) : (
        <div className="addbook__cover" aria-hidden />
      )}
      <div className="addbook__body">
        <h3 className="addbook__name">{work.title}</h3>
        <p className="addbook__meta">{[work.author, work.publisher].filter(Boolean).join(' · ')}</p>
        {editions && <p className="addbook__meta">{editions}</p>}
        {/* 늘 있는 자리라야 「꽂았습니다」로 바뀐 것을 화면을 읽어 주는 쪽이 알립니다. */}
        <div className="addbook__act" role="status">
          {shelved === undefined ? (
            <button type="button" className="chip" onClick={onAdd} aria-label={`「${work.title}」 책장에 꽂기`}>
              책장에 꽂기
            </button>
          ) : justAdded.has(shelved.id) ? (
            <>
              <span className="state state--held">{shelved.readOn.slice(0, 4)}년 선반에 꽂았습니다</span>
              <button
                ref={keepFocus}
                type="button"
                className="link-button"
                onClick={() => onUndo(shelved)}
              >
                되돌리기
              </button>
            </>
          ) : (
            <span className="state state--none">이미 꽂혀 있습니다</span>
          )}
        </div>
      </div>
    </li>
  );
}
