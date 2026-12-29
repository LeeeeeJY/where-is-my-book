import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BOOKSHELF_KEY } from '../domain/bookshelfStorage';

/**
 * **「내 책장」이 여러 파일에 걸쳐 지키는 약속들이 서로 어긋나지 않는지 봅니다.**
 *
 * <p>`siteUrl.test.ts` 와 같은 종류입니다. 어느 것이 어긋나도 오류가 나지 않습니다. 탭이 좁은
 * 화면에서 두 줄로 접히거나, 문서가 거짓말이 되거나, 책장을 열지 않은 사람까지 글꼴 500KB 를
 * 받는 것으로만 나타납니다.
 */
const path = (name: string) => fileURLToPath(new URL(`../../${name}`, import.meta.url));
const read = (name: string) => readFileSync(path(name), 'utf8');

const css = read('src/styles.css');
const bookshelfFiles = ['', 'Add', 'Case', 'Keep', 'Out'].map((n) => `src/components/Bookshelf${n}.tsx`);

describe('탭', () => {
  it('좁은 화면의 칸 수가 탭의 수와 같다', () => {
    const modes = /const MODES = \[([\s\S]*?)\] as const;/.exec(read('src/App.tsx'))![1];
    const tabs = modes.match(/^\s*\['/gm)!.length;
    const columns = /\.tabs\.tabs--mode \{ display: grid; grid-template-columns: repeat\((\d+),/.exec(css)![1];
    expect(Number(columns)).toBe(tabs);
  });
});

describe('기록이 남는 곳', () => {
  it('저장 열쇠가 있으면 개인정보처리방침이 책장을 말한다', () => {
    expect(BOOKSHELF_KEY).toBe('wimb.bookshelf.v1');
    const privacy = read('public/privacy.html');
    expect(privacy).toMatch(/<strong>내 책장에 꽂은 책/);
    expect(privacy).toMatch(/파일로 내보내기/);
  });

  it('자주 묻는 질문은 본문과 구조화 데이터에 함께 있다', () => {
    expect(read('public/faq.html').match(/내 책장은 무엇인가요\?/g)).toHaveLength(2);
  });

  it('이 화면은 책 검색 말고는 서버를 부르지 않는다', () => {
    for (const file of bookshelfFiles) {
      for (const [, names] of read(file).matchAll(/import \{([^}]*)\} from '\.\.\/api'/g)) {
        expect(names.split(',').map((name) => name.trim()).sort(), file).toEqual([
          'ApiUnavailable',
          'searchBooks',
        ]);
      }
    }
  });
});

describe('하루 한도를 넘긴 날', () => {
  it('안내 페이지로 보내지 않는다. 찾기만 안 될 뿐 책장은 볼 수 있다', () => {
    for (const file of bookshelfFiles) {
      expect(read(file), file).not.toMatch(/leaveIfDailyLimit|LIMIT_PAGE|'\/limit'/);
    }
    expect(read('src/components/BookshelfAdd.tsx')).toMatch(/isDailyLimit\(error\)/);
  });
});

describe('도트 글꼴', () => {
  it('글꼴 파일 옆에 라이선스 글이 있고, 우리 주소에서만 받는다', () => {
    const sources = [...css.matchAll(/src: url\('([^']+)'\)/g)].map((found) => found[1]);
    expect(sources).toEqual(['/fonts/Galmuri11.woff2']);
    expect(existsSync(path('public/fonts/Galmuri11.woff2'))).toBe(true);
    expect(read('public/fonts/Galmuri11-LICENSE.txt')).toMatch(/SIL Open Font License/i);
  });

  it('책장 판 안의 글자에만 걸려 있다', () => {
    const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const users = [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, , body]) => body.includes("'Galmuri11'"))
      .map(([, selector]) => selector.trim());
    expect(users).toEqual(['@font-face', '.bookcase__plate', '.spine__title']);
  });

  it('CLAUDE.md 에 「웹폰트를 받아 오지 않는다」가 남아 있지 않다', () => {
    expect(read('../CLAUDE.md')).not.toMatch(/웹폰트를 받아 오지 않/);
  });
});
