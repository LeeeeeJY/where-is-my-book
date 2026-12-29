import { useEffect, useRef, useState } from 'react';
import { ApiUnavailable, fetchLibraries } from './api';
import { BookSearch } from './components/BookSearch';
import { Bookshelf } from './components/Bookshelf';
import { Shelf } from './components/Shelf';
import { BrandMark } from './components/Brand';
import { MultiCheck } from './components/MultiCheck';
import { LibraryPicker } from './components/LibraryPicker';
import { useBookshelf } from './components/useBookshelf';
import { SAMPLE_LIBRARIES } from './data/sampleLibraries';
import { loadSelection, saveSelection } from './domain/selectionStorage';
import { paramsToSelection, selectionToParams } from './domain/selectionUrl';
import type { Library, UserPosition } from './domain/types';

/**
 * 주소를 쓰기 전에 한 번만 붙잡아 둡니다.
 *
 * 도서관 목록이 늦게 도착하는데 그 사이에 주소를 손대면, 공유받은 링크의 선택이
 * 복원되기도 전에 지워집니다.
 */
const INITIAL_SEARCH = window.location.search;

/**
 * 화면 넷. 노선 위에 역으로 놓입니다. 차례가 곧 역의 차례입니다. 늘리거나 줄이면 좁은
 * 화면의 칸 수(`styles.css` 의 `.tabs.tabs--mode`)도 함께 고치세요.
 */
const MODES = [
  ['single', '한 권 검색'],
  ['multi', '여러 권 검색'],
  ['shelf', '서가'],
  ['bookshelf', '내 책장'],
] as const;

type Mode = (typeof MODES)[number][0];

type Catalog =
  | { kind: 'loading' }
  /** API 서버에서 받은 실제 도서관 목록. */
  | { kind: 'api'; libraries: Library[] }
  /**
   * 실제 목록을 받지 못해 샘플로 화면만 확인하는 상태. 반드시 화면에 밝힙니다.
   *
   * `reason` 을 두는 이유는 사람이 할 일이 다르기 때문입니다. `unreachable` 은 서버를
   * 띄우거나 주소를 고쳐야 하고, `upstream` 은 서버는 멀쩡하니 정보나루 인증키를 봐야
   * 합니다. 둘을 같은 문구로 말하면 멀쩡한 서버를 다시 띄우게 됩니다.
   */
  | { kind: 'sample'; libraries: Library[]; reason: 'unreachable' | 'upstream' };

export default function App() {
  const [catalog, setCatalog] = useState<Catalog>({ kind: 'loading' });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [restored, setRestored] = useState(false);
  /*
   * **서가를 셋째 탭에 둡니다.** 검색하러 온 사람에게는 검색 칸만 보이는 편이 낫고,
   * 서가는 애초에 다른 행동이라 들어오는 문을 따로 두는 것이 맞습니다.
   */
  const [mode, setMode] = useState<Mode>('single');
  /**
   * 「내 주변」에서 잡은 위치. 도서관 선택 칸이 잡고 여러 권 검색이 거리를 재는 데 씁니다.
   * 한쪽 컴포넌트 안에 두면 다른 쪽이 볼 수 없어 여기에 올려 둡니다.
   */
  const [position, setPosition] = useState<UserPosition | null>(null);
  /*
   * **책장은 탭 안이 아니라 여기에 둡니다.** 탭을 옮기면 그 화면은 사라집니다. 기기에 적지
   * 못하는 브라우저에서는 화면이 들고 있는 것이 유일한 기록이라, 탭 안에 두면 서가에 한 번
   * 다녀온 것만으로 꽂은 책을 잃습니다.
   */
  const bookshelf = useBookshelf();
  /** 「내 책장」에서 한 권 검색으로 넘기는 검색어. 검색이 시작되면 비웁니다. */
  const [startTitle, setStartTitle] = useState<string | null>(null);
  const modeTabs = useRef<HTMLElement>(null);

  /*
   * 책장 아래쪽에서 눌렀으므로 그대로 두면 새 화면의 한가운데나 아래에 서게 됩니다. 누른
   * 단추도 사라져 키보드가 갈 곳을 잃습니다. 그래서 탭 줄로 데려오고 탭에 포커스를 줍니다.
   */
  useEffect(() => {
    if (startTitle === null) return;
    modeTabs.current?.scrollIntoView({ block: 'start' });
    modeTabs.current
      ?.querySelector<HTMLElement>('[aria-selected="true"]')
      ?.focus({ preventScroll: true });
  }, [startTitle]);

  useEffect(() => {
    let cancelled = false;
    fetchLibraries().then(
      (libraries) => {
        if (!cancelled) setCatalog({ kind: 'api', libraries });
      },
      (error) => {
        // 서버가 없어도 선택 화면은 동작해야 합니다. 다만 샘플이라는 것을 숨기지 않습니다.
        if (cancelled) return;
        setCatalog({
          kind: 'sample',
          libraries: SAMPLE_LIBRARIES,
          reason: error instanceof ApiUnavailable ? 'unreachable' : 'upstream',
        });
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const libraries = catalog.kind === 'loading' ? [] : catalog.libraries;

  // 목록이 도착한 뒤에야 번호를 도서관부호로 되돌릴 수 있습니다.
  // **URL 이 있으면 URL 이 이깁니다.** 공유받은 링크가 내 기존 선택으로 덮이면
  // 공유가 의미를 잃기 때문입니다.
  useEffect(() => {
    if (restored || libraries.length === 0) return;

    const fromUrl = paramsToSelection(new URLSearchParams(INITIAL_SEARCH), libraries);
    if (fromUrl.size > 0) {
      setSelected(fromUrl);
    } else {
      const stored = loadSelection();
      const known = new Set(libraries.map((l) => l.libCode));
      // 목록에서 사라진 도서관은 조용히 버립니다.
      if (stored) setSelected(new Set(stored.filter((code) => known.has(code))));
    }
    setRestored(true);
  }, [libraries, restored]);

  // 선택이 바뀔 때마다 브라우저에 저장하고 주소에도 반영합니다.
  useEffect(() => {
    if (!restored) return;
    saveSelection([...selected]);

    const url = new URL(window.location.href);
    url.searchParams.delete('libs');
    url.searchParams.delete('libsb');
    const params = selectionToParams(selected, libraries);
    if (params) url.searchParams.set(params.key, params.value);
    window.history.replaceState(null, '', url);
  }, [selected, libraries, restored]);

  return (
    <div className="app">
      <header className="app__head">
        <div className="brand">
          <BrandMark />
          {/* 약어만 두면 무엇을 하는 곳인지 알 수 없으므로 풀이를 같은 제목 안에 둡니다. */}
          <h1 className="brand__title">
            <span className="brand__mark">WIMB</span>
            <span className="brand__name">Where Is My Book</span>
          </h1>
        </div>
        <p className="muted">
          자주 가는 도서관을 골라 두면, 읽고 싶은 책이 그 중 어디에 있는지 알려 줍니다.
        </p>

      </header>

      {catalog.kind === 'sample' && (
        <div className="banner banner--warn">
          {catalog.reason === 'unreachable' ? (
            <>
              <strong>API 서버에 연결하지 못했습니다.</strong> 지금 보이는 도서관{' '}
              {catalog.libraries.length}곳은 화면 확인용 샘플이고, 책 검색도 동작하지 않습니다.
              서버를 띄우면 전국 공공도서관 목록이 그 자리에 들어옵니다.
            </>
          ) : (
            <>
              <strong>도서관 목록을 받지 못했습니다.</strong> 서버는 응답했지만 정보나루에서
              목록을 가져오지 못했습니다. 인증키가 아직 활성화되지 않았을 수 있습니다. 지금
              보이는 도서관 {catalog.libraries.length}곳은 화면 확인용 샘플이고, 책 검색도
              동작하지 않습니다.
            </>
          )}
        </div>
      )}

      {catalog.kind === 'loading' ? (
        <p className="muted">도서관 목록을 받는 중입니다.</p>
      ) : (
        <main className={mode === 'bookshelf' ? 'layout layout--bookshelf' : 'layout'}>
          <LibraryPicker
            libraries={libraries}
            selected={selected}
            onChange={setSelected}
            position={position}
            onPosition={setPosition}
          />

          {/*
            **화면 전환은 선 하나에 역 넷이고, 격자의 한 칸입니다.** 넓은 화면에서는 두 칸
            위를 가로지르는 첫 줄에 서고, 좁은 화면에서는 DOM 순서 그대로 도서관 선택과
            내용 사이에 섭니다. 자리는 CSS 가 정하고 여기에는 한 벌만 둡니다.

            **좁은 화면에서 머리말로 올리지 마세요.** 2026-11-23 에 한 번 올렸다가 그날
            되돌렸습니다. 휴대폰에서는 화면이 위아래로 쌓이고 사람이 머무는 곳은 내용인데,
            탭이 도서관 선택 칸 위에 있으면 화면을 바꿀 때마다 그 칸을 통째로 거슬러
            올라가야 합니다. 실제로 그렇게 불편하다는 말을 들었습니다.
          */}
          <nav ref={modeTabs} className="tabs tabs--mode" role="tablist" aria-label="화면 전환">
            {MODES.map(([key, label]) => (
              <button
                key={key}
                role="tab"
                aria-selected={mode === key}
                className={mode === key ? 'tab tab--active' : 'tab'}
                onClick={() => setMode(key)}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="results-column">
            {mode === 'single' && (
              <BookSearch
                libraries={libraries}
                selected={selected}
                startTitle={startTitle}
                onStarted={() => setStartTitle(null)}
              />
            )}
            {mode === 'multi' && (
              <MultiCheck libraries={libraries} selected={selected} position={position} />
            )}
            {/*
              **서가도 다른 탭과 같은 자리에 그립니다.** 한때 화면을 통째로 덮고 아래
              탭 바를 쓰게 했는데, 탭을 누르는 순간 예고 없이 배치가 바뀌어 다른 데로
              온 것처럼 보였습니다. 탭이 제자리에 있으면 이동이 이동으로 읽힙니다.

              **넓은 화면에서도 좁지 않습니다.** 1,100px 에서 도서관 선택 칸을 빼도
              오른쪽이 780px 이라 한 줄에 네 권이면 표지가 180px 입니다. 휴대폰의
              81px 보다 두 배 넓습니다.
            */}
            {mode === 'shelf' && <Shelf libraries={libraries} selected={selected} />}
            {mode === 'bookshelf' && (
              <Bookshelf
                {...bookshelf}
                onFindLibraries={(title) => {
                  setStartTitle(title);
                  setMode('single');
                }}
              />
            )}
          </div>
        </main>
      )}

      {/*
        정보나루는 국립중앙도서관이 운영하는 서비스입니다. 가운뎃점으로 이으면 서로 다른 두
        곳에서 데이터를 받아 오는 것처럼 읽히는데, 지금 쓰는 출처는 정보나루 하나뿐입니다.
        국립중앙도서관 ISBN 서지정보 API 는 별도 서비스이고 아직 붙이지 않았습니다.
        그것을 붙이면 그때 출처를 하나 더 적습니다.
      */}
      <footer className="app__foot muted">
        <div>
          출처:{' '}
          <a href="https://www.data4library.kr" target="_blank" rel="noreferrer noopener">
            도서관 정보나루
          </a>{' '}
          (국립중앙도서관)
        </div>
        {/*
          **개인정보처리방침을 출처와 한 줄에 두지 마세요.** 가운뎃점으로 이어 붙였더니
          출처가 두 곳인 것처럼, 「개인정보처리방침」까지 데이터를 받아 오는 곳 이름으로
          읽혔습니다. 바로 위에서 정보나루와 국립중앙도서관을 가운뎃점으로 잇지 않는
          것과 같은 이유입니다. 성격이 다른 것은 줄을 나눕니다.

          **그리고 앱 밖의 정적 페이지라 리액트 라우팅을 타지 않습니다.** 자바스크립트가
          돌지 않아도, API 서버가 죽어 있어도 열려야 하기 때문입니다. 그래서 `<a>` 로
          그냥 넘깁니다. 주소 규칙은 `vercel.json` 에 있습니다.
        */}
        <div>
          <a href="/faq">자주 묻는 질문</a> · <a href="/privacy">개인정보처리방침</a>
        </div>
      </footer>
    </div>
  );
}
