// Written by tools/scripts/lasertag-words.mjs: don't edit by hand.
import type { AppLang } from '../../../i18n/barq-i18n';
import type { Filled } from './filled';

/** Each language is its own download, asked for by whoever reads it. */
export const FILLED: Partial<Record<AppLang, () => Promise<Filled>>> = {};
