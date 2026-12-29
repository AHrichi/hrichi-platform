import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { BarqI18n } from '../i18n/barq-i18n';
import { setupTeam } from '../testing/fake-backend';
import { ARENA_TOOLS } from './i18n/arena-tools.en';
import { type Filled, linesOf, type Piece } from './i18n/filled/filled';
import { FIND } from './i18n/find.en';
import { WORDS } from './i18n/words.en';
import { GUIDE_NAMES, TEAM, TEAM_LANGUAGES } from './team-i18n';

/** Stands for a translation: every English line between « and ». */
const marked = (...pieces: Piece<unknown>[]): Filled =>
  Object.fromEntries(
    pieces.map((piece) => [
      piece.id,
      Object.fromEntries(
        Object.entries(linesOf(piece.en)).map(([id, say]) => [id, `«${say}»`]),
      ),
    ]),
  );
const FIRST = [TEAM, GUIDE_NAMES, ARENA_TOOLS, FIND];

function speaking(languages: { fr?: Filled; ar?: Filled }) {
  setupTeam();
  TestBed.overrideProvider(TEAM_LANGUAGES, {
    useValue: Object.fromEntries(
      Object.entries(languages).map(([lang, words]) => [
        lang,
        () => Promise.resolve(words),
      ]),
    ),
  });
}
async function open(path: string, lang: 'fr' | 'ar', title: string) {
  const h = await RouterTestingHarness.create(path);
  await TestBed.inject(BarqI18n).setLanguage(lang);
  const root = h.fixture.nativeElement as HTMLElement;
  await vi.waitFor(
    () => {
      h.detectChanges();
      expect(root.querySelector('h1')?.textContent?.trim()).toBe(title);
    },
    { timeout: 10_000 },
  );
  const language = (selector: string) => {
    const element = root.querySelector(selector);
    return [element?.getAttribute('lang'), element?.getAttribute('dir')];
  };
  return { root, language };
}

beforeEach(() => localStorage.clear());

describe('the team app in another language', () => {
  it('says so, in that language, while it is only in English', async () => {
    speaking({});
    const { root, language } = await open(
      '/guides/words',
      'ar',
      TEAM.en.pages.words.title,
    );
    await vi.waitFor(() =>
      expect(root.textContent).toContain('هذه الصفحات بالإنجليزية'),
    );
    expect(language('lt-team-frame')).toEqual(['en', 'ltr']);
  }, 20_000);

  it('speaks it once the first pieces are whole; the rest is marked English', async () => {
    speaking({ ar: marked(...FIRST) });
    const { root, language } = await open(
      '/guides/words',
      'ar',
      `«${TEAM.en.pages.words.title}»`,
    );
    expect(language('lt-team-frame')).toEqual(['ar', 'rtl']);
    expect(language('lt-words-page')).toEqual(['en', 'ltr']);
    expect(root.querySelector('h2')?.textContent).toBe(WORDS.en[0].title);
    expect(root.textContent).not.toContain('هذه الصفحات بالإنجليزية');
  }, 20_000);

  it('speaks a later piece as soon as it is whole', async () => {
    speaking({ fr: marked(...FIRST, WORDS) });
    const { language } = await open(
      '/guides/words',
      'fr',
      `«${TEAM.en.pages.words.title}»`,
    );
    expect(language('lt-words-page')).toEqual(['fr', 'ltr']);
  }, 20_000);

  it('stays in English while a first piece is missing', async () => {
    speaking({ fr: marked(TEAM, GUIDE_NAMES, WORDS) });
    const { language } = await open(
      '/guides/words',
      'fr',
      TEAM.en.pages.words.title,
    );
    expect(language('lt-team-frame')).toEqual(['en', 'ltr']);
    expect(language('lt-words-page')).toEqual(['en', 'ltr']);
  }, 20_000);
});
