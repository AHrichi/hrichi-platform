import { withRealImports } from './real-imports';

describe('withRealImports', () => {
  it('cuts an Angular path that doesn’t exist back to its package', () => {
    expect(
      withRealImports({
        id: 'computed-syntax',
        code: "import { signal, computed } from '@angular/core/rxjs-signals';\n\nconst a = signal(0);",
        steps: [{ narration: 'From "@angular/core/signals".', ops: [1, null] }],
      }),
    ).toEqual({
      id: 'computed-syntax',
      code: "import { signal, computed } from '@angular/core';\n\nconst a = signal(0);",
      steps: [{ narration: 'From "@angular/core".', ops: [1, null] }],
    });
  });

  it.each([
    "import { toSignal } from '@angular/core/rxjs-interop';",
    "import { provideHttpClientTesting } from '@angular/common/http/testing';",
    "import { form } from '@angular/forms/signals';",
    "import { MatButton } from '@angular/material/button';",
    "import { map } from 'rxjs/operators';",
    "import { readFile } from 'node:fs/promises';",
  ])('leaves %s alone', (code) => {
    expect(withRealImports(code)).toBe(code);
  });

  it('passes on what isn’t a block', () => {
    expect(withRealImports(null)).toBeNull();
    expect(withRealImports(undefined)).toBeUndefined();
  });
});
