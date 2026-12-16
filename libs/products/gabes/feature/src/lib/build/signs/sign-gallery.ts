import {
  type Activity,
  type CourseElement,
  type Lang,
  type Localized,
} from '@ah/products/gabes/domain';
import {
  ACTIVITY_TEMPLATES,
  designFromTemplate,
  SIGN_ELEMENT_KINDS,
  type SignDesign,
  type SignTemplate,
  signTemplate,
  TYPE_TEMPLATES,
} from '@ah/products/gabes/domain/signs';
import type { SignI18n } from './sign-i18n';

/**
 * The gallery's entries: each template, once per activity on the board
 * and once per course element when the park has them (so the board names
 * the real zip line and carries the element's code), else once per kind.
 */
export interface GalleryEntry {
  readonly key: string;
  readonly template: SignTemplate;
  readonly name: Localized;
  readonly code: string;
  readonly subject: SignDesign['subject'];
}

const same = (text: string): Localized => ({ ar: text, fr: text, en: text });

export function galleryEntries(
  activities: readonly Activity[],
  elements: readonly CourseElement[],
  kindName: (kind: string, lang: Lang) => string,
  symbolName: (id: string, lang: Lang) => string,
): { type: GalleryEntry[]; activity: GalleryEntry[]; element: GalleryEntry[] } {
  const type = TYPE_TEMPLATES.map((template) => ({
    key: template.id,
    template,
    name: same(''),
    code: '',
    subject: null,
  }));
  const activity =
    activities.length > 0
      ? activities.flatMap((a) => {
          const template = signTemplate(`activity-${a.kind}`);
          return template
            ? [
                {
                  key: `${template.id}:${a.id}`,
                  template,
                  name: a.name,
                  code: '',
                  subject: { kind: 'activity' as const, id: a.id },
                },
              ]
            : [];
        })
      : ACTIVITY_TEMPLATES.map((template) => {
          const icon = template.symbols[0] ?? '';
          return {
            key: template.id,
            template,
            name: {
              ar: symbolName(icon, 'ar'),
              fr: symbolName(icon, 'fr'),
              en: symbolName(icon, 'en'),
            },
            code: '',
            subject: null,
          };
        });
  const games = elements.filter((e) => SIGN_ELEMENT_KINDS.includes(e.kind));
  const element =
    games.length > 0
      ? games.flatMap((e) => {
          const template = signTemplate(`element-${e.kind}`);
          return template
            ? [
                {
                  key: `${template.id}:${e.id}`,
                  template,
                  name: e.name ? same(e.name) : kindLocal(e.kind, kindName),
                  code: e.code,
                  subject: { kind: 'element' as const, id: e.id },
                },
              ]
            : [];
        })
      : SIGN_ELEMENT_KINDS.map((kind) => {
          const template = signTemplate(`element-${kind}`) as SignTemplate;
          return {
            key: template.id,
            template,
            name: kindLocal(kind, kindName),
            code: '',
            subject: { kind: 'game-kind' as const, id: kind },
          };
        });
  return { type, activity, element };
}

function kindLocal(
  kind: string,
  kindName: (kind: string, lang: Lang) => string,
): Localized {
  return {
    ar: kindName(kind, 'ar'),
    fr: kindName(kind, 'fr'),
    en: kindName(kind, 'en'),
  };
}

/** The design an entry starts, in the shown languages. */
export function entryDesign(
  entry: GalleryEntry,
  i18n: SignI18n,
  options: { id: string; now: string; langs?: readonly Lang[] },
): SignDesign {
  const texts = i18n.templateTexts(entry.template, entry.name, entry.code);
  const name =
    i18n.templateTitle(entry.template, i18n.local(entry.name), entry.code) ||
    i18n.t().types[entry.template.type].name;
  return designFromTemplate(entry.template, texts, {
    ...options,
    name,
    subject: entry.subject,
  });
}
