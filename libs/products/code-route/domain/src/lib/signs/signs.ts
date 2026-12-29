import type { SignFamily } from '../course/course.model';
import { SIGN_WORDS, type SignCode, type SignWords } from './sign-words';

export type { SignCode } from './sign-words';

export interface Sign extends SignWords {
  readonly code: SignCode;
}

export const SIGNS: readonly Sign[] = (
  Object.keys(SIGN_WORDS) as SignCode[]
).map((code) => ({ code, ...SIGN_WORDS[code] }));

export const signsOf = (family: SignFamily): readonly Sign[] =>
  SIGNS.filter((sign) => sign.family === family);

export const signOf = (code: SignCode): Sign => ({ code, ...SIGN_WORDS[code] });
