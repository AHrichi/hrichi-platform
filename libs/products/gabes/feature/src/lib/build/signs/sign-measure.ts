import { Injectable } from '@angular/core';
import type { TextMeasure } from '@ah/products/gabes/domain/signs';
import { canvasMeasure } from './sign-export';

/** One shared, cached text measurer in the sign's font. */
@Injectable({ providedIn: 'root' })
export class SignMeasure {
  readonly fn: TextMeasure = canvasMeasure();
}
