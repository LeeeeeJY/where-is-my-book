import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import type { Bookshelf } from '../domain/bookshelf';
import { exportName, exportText, importInto, importMessage } from '../domain/bookshelfFile';
import type { ImportResult } from '../domain/bookshelfFile';

/** 기록 지키기. 파일은 이 기기에 만들어지고 이 기기에서 읽힙니다. 어디로도 보내지 않습니다. */
export function BookshelfKeep({
  shelf,
  onEdit,
}: {
  shelf: Bookshelf;
  onEdit: (change: (shelf: Bookshelf) => Bookshelf) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);

  function save() {
    const now = new Date();
    const url = URL.createObjectURL(new Blob([exportText(shelf, now)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = exportName(now);
    link.click();
    // 바로 거두면 내려받기가 시작되기 전에 주소가 사라지는 브라우저가 있습니다.
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  async function load(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    const text = await file.text().catch(() => '');
    // 비워 두지 않으면 같은 파일을 다시 골랐을 때 아무 일도 일어나지 않습니다.
    input.value = '';

    let result: ImportResult | null = importInto(shelf, text);
    if (result !== null) {
      // 다른 창이 그사이 꽂은 책까지 견주려면 저장된 것을 다시 읽은 위에서 더해야 합니다.
      onEdit((now) => {
        result = importInto(now, text);
        return result?.shelf ?? now;
      });
    }
    setMessage(
      result === null
        ? '이 파일은 읽을 수 없습니다. 이 화면에서 내보낸 파일인지 확인해 주세요.'
        : importMessage(result),
    );
  }

  return (
    <section className="keep" aria-label="기록 지키기">
      <p className="bookshelf__note">
        책장은 이 기기의 브라우저에만 남습니다. 브라우저에 저장된 내용을 지우면 함께 사라지고,
        사파리는 오래 들르지 않은 사이트의 내용을 스스로 지우기도 합니다. 가끔 파일로 내보내
        두세요.
      </p>
      <div className="chips">
        <button type="button" className="chip" onClick={save} disabled={shelf.books.length === 0}>
          파일로 내보내기
        </button>
        <button type="button" className="chip" onClick={() => picker.current?.click()}>
          파일에서 가져오기
        </button>
        <input ref={picker} type="file" accept=".json,application/json" hidden onChange={load} />
      </div>
      <div role="status">{message && <div className="banner banner--info">{message}</div>}</div>
    </section>
  );
}
