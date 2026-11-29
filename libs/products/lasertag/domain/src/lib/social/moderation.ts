/**
 * A first, local check on what players write where others read it: clan
 * names, mottos and chat. It catches common insults in English, French,
 * Arabic and Tunisian Derja (Arabic letters and Latin "Arabizi"), with
 * the usual disguises (c4ps, sp.a.c.e.d, repeated letters). It also keeps
 * links, phone numbers and e-mail addresses out of chat, because children
 * use the app and contact details are how grooming starts.
 *
 * It is a floor, not a moderator: reports, officers hiding messages and
 * an AI check (P6) sit on top. The venue extends the list as it learns
 * what players actually write.
 */
export type ModerationProblem = 'blocked' | 'contact';

/** Whole words only: short ones would flag innocent words otherwise. */
const WORDS = [
  // English
  'fuck',
  'fucker',
  'fucking',
  'shit',
  'bitch',
  'cunt',
  'whore',
  'slut',
  'bastard',
  'dick',
  'pussy',
  'asshole',
  'retard',
  'faggot',
  'wanker',
  // French
  'putain',
  'merde',
  'salope',
  'connard',
  'connasse',
  'encule',
  'pute',
  'batard',
  'nique',
  'niquer',
  'ntm',
  'fdp',
  'pd',
  'bouffon',
  'enfoire',
  // Arabic and Derja, in Arabic letters
  'قحبه',
  'قحبة',
  'شرموطه',
  'شرموطة',
  'زبي',
  'زب',
  'نيك',
  'نيكمك',
  'منيوك',
  'ميبون',
  'زامل',
  'كس',
  'كسمك',
  'عطاي',
  'طحان',
  'متناك',
  // Derja in Latin letters
  'zebi',
  'zeby',
  'zab',
  'nik',
  'nikomok',
  'nayek',
  'mnayek',
  'manyouk',
  'kahba',
  'qahba',
  '9ahba',
  '9a7ba',
  'sharmouta',
  'charmouta',
  'miboun',
  'mibun',
  'zamel',
  'zamal',
  'tahan',
  '3atay',
  'kos',
  'koss',
  'kosomok',
  'zok',
  'zokomok',
];

/**
 * Roots that are insults wherever they appear inside a word. Short roots
 * that hide inside place names (the "Scunthorpe problem") stay whole-word.
 */
const ROOTS = [
  'fuck',
  'shit',
  'bitch',
  'putain',
  'salop',
  'encul',
  'sharmout',
  'charmout',
  'kahb',
  'nikomok',
];

const LEET: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '@': 'a',
  $: 's',
  '!': 'i',
};

/** Lower case, accents and Arabic diacritics off, letter variants folded. */
function fold(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/ـ/g, '')
    .replace(/[آأإٱ]/g, 'ا')
    .replace(/ى/g, 'ي');
}

/** "fuuuck" → "fuck": three or more of a letter become one. */
const squeeze = (word: string) => word.replace(/(.)\1{2,}/gu, '$1');

function variants(word: string): string[] {
  const plain = squeeze(word);
  const leet = squeeze([...word].map((c) => LEET[c] ?? c).join(''));
  const single = plain.replace(/(.)\1+/gu, '$1');
  return [...new Set([plain, leet, single])];
}

const WORD_SET = new Set(WORDS.map(fold));

/** Words, and the whole text with separators taken out ("f.u.c.k"). */
function tokens(text: string): string[] {
  const words = text.split(/[^\p{L}\p{N}@$!]+/u).filter(Boolean);
  const joined = text.replace(/[^\p{L}\p{N}@$!]+/gu, '');
  const spelled = words.every((w) => [...w].length <= 2) && words.length > 2;
  return spelled ? [...words, joined] : words;
}

const LINK =
  /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|tn|fr|io|me|gg|ly)\b)/i;
const EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
/** Eight digits or more, however spaced: Tunisian numbers have eight. */
const PHONE = /(?:\d[\s.\-()]*){8,}/;
const HANDLES = /\b(insta|instagram|snap|snapchat|whatsapp|telegram|tiktok)\b/i;

/** Null when the text may be shown, or why not. */
export function moderate(text: string): ModerationProblem | null {
  const folded = fold(text);
  for (const token of tokens(folded)) {
    for (const v of variants(token)) {
      if (WORD_SET.has(v)) return 'blocked';
      if (ROOTS.some((root) => v.includes(root))) return 'blocked';
    }
  }
  return null;
}

/** Chat also keeps contact details out. */
export function moderateMessage(text: string): ModerationProblem | null {
  const blocked = moderate(text);
  if (blocked) return blocked;
  const folded = fold(text);
  if (LINK.test(folded) || EMAIL.test(folded) || PHONE.test(folded)) {
    return 'contact';
  }
  return HANDLES.test(folded) ? 'contact' : null;
}
