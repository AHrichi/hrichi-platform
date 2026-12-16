import { computed, inject, Injectable } from '@angular/core';
import type { Lang, Localized } from '@ah/products/gabes/domain';
import type {
  SignalWord,
  SignTemplate,
  TemplateText,
} from '@ah/products/gabes/domain/signs';
import { GabesI18n } from '../../i18n/gabes-i18n';
import { SIGN_AR } from './i18n/sign-copy.ar';
import { type SignCopy, SIGN_EN } from './i18n/sign-copy.en';
import { SIGN_FR } from './i18n/sign-copy.fr';

/**
 * Every language's words, together: a sign prints several languages at
 * once, whatever the app's language. Only the designer's screens import
 * this, so it loads with them (like the tour's words).
 */
export const SIGN_COPY: Readonly<Record<Lang, SignCopy>> = {
  en: SIGN_EN,
  fr: SIGN_FR,
  ar: SIGN_AR,
};

const LANGS: readonly Lang[] = ['ar', 'fr', 'en'];

/** Fills `{name}` and `{code}`; drops a placeholder left empty. */
function fill(text: string, vars: Readonly<Record<string, string>>): string {
  return text
    .replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

@Injectable({ providedIn: 'root' })
export class SignI18n {
  readonly app = inject(GabesI18n);
  readonly lang = this.app.lang;
  readonly t = computed(() => SIGN_COPY[this.lang()]);

  /** The signal word as printed, in each language. */
  signalWords(word: SignalWord | null): Localized | undefined {
    if (!word) return undefined;
    return {
      ar: SIGN_AR.signal[word],
      fr: SIGN_FR.signal[word],
      en: SIGN_EN.signal[word],
    };
  }

  /**
   * A template's words in every language, with the game's name and code.
   * `name` is per language (an activity's name, an element kind's).
   */
  templateTexts(
    template: SignTemplate,
    name: Localized,
    code = '',
  ): Record<Lang, TemplateText> {
    const out = {} as Record<Lang, TemplateText>;
    for (const l of LANGS) {
      const t = SIGN_COPY[l].templates[template.id] ?? {
        title: '',
        body: '',
        steps: [],
      };
      const vars = { name: name[l], code };
      out[l] = {
        title: fill(t.title, vars),
        body: fill(t.body, vars),
        steps: t.steps.map((s) => fill(s, vars)),
        ...(t.footer !== undefined ? { footer: fill(t.footer, vars) } : {}),
      };
    }
    return out;
  }

  /** A template's title in the reader's language, for the gallery. */
  templateTitle(template: SignTemplate, name: string, code = ''): string {
    const t = this.t().templates[template.id];
    return t ? fill(t.title, { name, code }) : template.id;
  }

  symbolName(id: string): string {
    const s = this.t().symbols;
    const arrow = /^([a-z])-arrow-(.+)$/.exec(id);
    if (arrow) {
      const frame =
        arrow[1] === 'e' ? 'safe' : arrow[1] === 'f' ? 'fire' : 'info';
      return s.arrow(
        this.t().frames[frame],
        s.arrows[arrow[2] as string] ?? '',
      );
    }
    return s.names[id] ?? id;
  }

  local(text: Localized): string {
    return text[this.lang()] || text.en;
  }
}
