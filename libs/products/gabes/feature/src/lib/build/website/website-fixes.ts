import type { Lang, Localized } from '@ah/products/gabes/domain';
import {
  type ContentProblem,
  SEASONS,
  type SeasonId,
  type SiteContent,
  type SiteTexts,
  text,
  type TicketProblem,
} from '@ah/products/gabes/domain/site';
import type { AhFixItem } from '@ah/ui';
import type { TicketCopy } from './i18n/ticket-copy.en';
import type { FixField, WebsiteCopy } from './i18n/website-copy.en';
import type { WebsiteTab } from './website-screen';

/**
 * The Website page's "Show me the fix" (ADR-0047): each problem said with
 * where it is and what to do, and the field on the page that shows it.
 */

/** Which tab a problem's place is on. */
export function tabOf(at: string): WebsiteTab {
  switch (at.split('.')[0]) {
    case 'theme':
      return 'theme';
    case 'texts':
      return 'texts';
    case 'activities':
      return 'activities';
    case 'offers':
      return 'offers';
    case 'openDay':
    case 'countdowns':
      return 'events';
    case 'faq':
    case 'why':
      return 'faq';
    case 'contact':
    case 'seo':
      return 'contact';
    case 'cinema':
      return 'cinema';
    case 'tickets':
      return 'tickets';
    default:
      return 'layout';
  }
}

const LANGS: ReadonlySet<string> = new Set<Lang>(['ar', 'fr', 'en']);

/** Where the designer shows a ticket problem. */
const TICKET_PLACE: Readonly<Record<TicketProblem, string>> = {
  'bad-color': 'colors',
  'low-contrast': 'colors',
  'low-accent-contrast': 'colors',
  'no-code': 'blocks',
  'bad-blocks': 'blocks',
  'bad-image': 'image',
};

/** The field that shows a problem, when it is not the problem's place. */
export function fixTarget(at: string): string {
  const design = /^tickets\.(?:films\.\d+\.)?design\.(.+)$/.exec(at);
  if (design) {
    return `tickets.design.${TICKET_PLACE[design[1] as TicketProblem] ?? 'colors'}`;
  }
  if (/^tickets\.films\.\d+\.film$/.test(at)) return 'tickets.target';
  return at;
}

/**
 * The ticket a problem is on: a film's title, null for the default one,
 * undefined when it isn't on a ticket.
 */
export function ticketOf(
  at: string,
  c: SiteContent,
): string | null | undefined {
  if (!at.startsWith('tickets.')) return undefined;
  const film = /^tickets\.films\.(\d+)\./.exec(at);
  return film ? (c.tickets.films[Number(film[1])]?.film ?? null) : null;
}

export interface FixCopy {
  readonly t: WebsiteCopy;
  readonly tk: TicketCopy;
  /** The app's language, for the names of things. */
  readonly lang: Lang;
}

/** The page's problems, each as a line of "To fix". */
export function fixItems(
  problems: readonly ContentProblem[],
  c: SiteContent,
  copy: FixCopy,
): AhFixItem[] {
  const seen = new Set<string>();
  const out: AhFixItem[] = [];
  for (const p of problems) {
    const item = {
      path: p.at,
      where: whereOf(p.at, c, copy),
      what: whatOf(p, copy),
    };
    const key = `${item.path}|${item.what}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function short(s: string, max = 40): string {
  const t = s.trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/** "Open day · Times", "Texts · Big title · العربية". */
export function whereOf(at: string, c: SiteContent, copy: FixCopy): string {
  const { t, tk } = copy;
  const named = (l: Localized | undefined) => short(text(l, copy.lang));
  const parts = at.split('.');
  const lang = LANGS.has(parts[parts.length - 1] ?? '')
    ? (parts.pop() as Lang)
    : null;
  const [head = '', second, ...rest] = parts;
  const index = second !== undefined && /^\d+$/.test(second) ? +second : -1;
  const out: string[] = [t.tabs[tabOf(at)]];
  let field: string | undefined = parts[parts.length - 1];

  switch (head) {
    case 'texts':
      out.push(t.texts.names[second as keyof SiteTexts] ?? '');
      field = undefined;
      break;
    case 'openDay':
      out[0] = t.events.openDay;
      break;
    case 'countdowns':
      out[0] = t.events.soon;
      if (index >= 0)
        out.push(named(c.countdowns[index]?.title) || `${index + 1}`);
      field = rest[0];
      break;
    case 'activities':
    case 'offers': {
      const list = head === 'activities' ? c.activities : c.offers;
      if (index >= 0) {
        const it = list[index];
        out.push(named(it?.name) || it?.slug || `${index + 1}`);
        field = rest[0];
      }
      break;
    }
    case 'faq':
      out[0] = t.faq.title;
      if (index >= 0) out.push(`“${named(c.faq[index]?.q) || index + 1}”`);
      field = rest[0];
      break;
    case 'why':
      out[0] = t.why.title;
      if (index >= 0) out.push(`“${named(c.why[index]?.title) || index + 1}”`);
      field = rest[0];
      break;
    case 'gallery':
      out.push(t.fix.photo(`${index + 1}`));
      field = undefined;
      break;
    case 'theme':
      if (second === 'windows') {
        const w = /^theme\.windows\.(\d+)/.exec(at);
        out.push(
          w
            ? `${t.fix.fields.windows} ${Number(w[1]) + 1}`
            : t.fix.fields.windows,
        );
        field = undefined;
      } else if (second === 'heroImages') {
        const season = SEASONS[rest[0] as SeasonId];
        out.push(t.fix.fields.heroImages, season ? named(season.name) : '');
        field = undefined;
      }
      break;
    case 'tickets': {
      const film = ticketOf(at, c);
      out.push(film ? `“${short(film)}”` : tk.everyFilm);
      const place = fixTarget(at).split('.').pop();
      field = undefined;
      if (place === 'colors') out.push(tk.colorsTitle);
      else if (place === 'blocks') out.push(tk.blocksTitle);
      else if (place === 'image') out.push(tk.imageTitle);
      else if (place === 'target') out.push(tk.designFor);
      break;
    }
    case 'cinema':
      field = undefined;
      break;
  }

  if (field && field in t.fix.fields) {
    out.push(t.fix.fields[field as FixField]);
  }
  if (lang) out.push(t.langs[lang]);
  return out.filter((s) => s.trim() !== '').join(' · ');
}

/** What to do there: "Write it in Arabic.", "The end must come after the start." */
export function whatOf(p: ContentProblem, copy: FixCopy): string {
  const { t, tk } = copy;
  const f = t.fix;
  const parts = p.at.split('.');
  const last = parts[parts.length - 1] ?? '';
  const lang = LANGS.has(last) ? (last as Lang) : null;
  const field = lang ? parts[parts.length - 2] : last;
  switch (p.kind) {
    case 'missing-text':
      return lang ? f.writeIn(t.langs[lang]) : f.write;
    case 'too-long':
      return lang ? f.shortenIn(t.langs[lang]) : f.shorten;
    case 'bad-date':
      return (
        (field && f.dates[field as keyof typeof f.dates]) ||
        t.problems['bad-date']
      );
    case 'bad-number':
      return (
        (field && f.numbers[field as keyof typeof f.numbers]) ||
        t.problems['bad-number']
      );
    case 'bad-image':
      return f.badImage;
    case 'bad-contact':
      if (field === 'phone' || field === 'whatsapp') return f.contact.phone;
      if (field === 'email') return f.contact.email;
      if (field === 'lat') return f.contact.lat;
      return f.contact.link;
    case 'bad-ticket': {
      const design = /design\.(.+)$/.exec(p.at);
      return (
        (design && tk.problems[design[1] as TicketProblem]) ||
        t.problems['bad-ticket']
      );
    }
    default:
      return t.problems[p.kind];
  }
}
