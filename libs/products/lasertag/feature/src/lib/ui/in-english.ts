import { Directive } from '@angular/core';

/**
 * Words that only exist in English so far (`EVENING_EN`, ADR-0070): read out
 * and laid out as the English they are, inside a page in any language. For
 * inline elements, so the line stays on the page's own side.
 */
@Directive({ selector: '[ltEnglish]', host: { lang: 'en', dir: 'ltr' } })
export class InEnglish {}
