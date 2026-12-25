import type { Block, BlockOf } from '@ah/products/studylm/lessons';

/**
 * What is wrong with a block that the app runs itself, or null when it
 * plays. Only running it tells: code that imports a library fits the format
 * and then shows the learner an error.
 */
export async function runFault(block: Block): Promise<string | null> {
  if (block.kind !== 'code-trace' && block.kind !== 'event-loop') return null;
  if (block.mode !== 'execute') return null;
  const { runJavaScript } = await import('@ah/products/studylm/tracer');
  const run = runJavaScript(
    block.code,
    block.kind === 'code-trace' ? { call: block.call } : {},
  );
  const shown = block.kind === 'code-trace' ? run.frames : run.events;
  if (!run.error && shown.length > 0) return null;
  return `The app runs this code alone, and ${run.error ? `it stopped with "${run.error.slice(0, 60)}"` : 'nothing happened'}. Write plain JavaScript with no imports, libraries or network: put a small stand-in for anything it needs in the code itself.`;
}

interface Look {
  path: string;
  message: string;
}

const QUESTION = {
  path: '/options',
  message:
    'Proofread this question as an expert. Work out for yourself, option by option, what is right, using the facts given. An option marked wrong that would also work must be replaced by one that fails; a right option that is not marked right must be.',
};
const EXPLANATION = {
  path: '/explanation',
  message:
    'Correct any false sentence. Name options by a few of their words, never by number or letter: the learner sees neither. Keep it under 350 characters.',
};
const UNCHANGED = {
  path: '/',
  message:
    'Keep everything that is right as it is. If all of it is, return the block unchanged.',
};

const IMPORTS: Look = {
  path: '/code',
  message:
    'Correct an import path that does not exist: a package exports from its own documented entry points only. Leave an import out if you are not certain of its path.',
};
const OUTPUT: Look = {
  path: '/expected',
  message:
    'Proofread this as an expert. Work out what the code prints line by line, by the real rules of the language and library: what is cached, copied, or changed without anyone being told. Correct "expected" and the explanation where they are wrong.',
};
const ORDERED: Look = {
  path: '/lines',
  message:
    'Proofread this code as an expert. Put together in the order given, with the blanks filled, it must compile and do what the prompt asks. Correct a line that would not, such as a class field read without "this.". Keep every ___ as it is.',
};

const PROOFREAD: { [kind in Block['kind']]?: readonly Look[] } = {
  quiz: [QUESTION, EXPLANATION, UNCHANGED],
  predict: [
    {
      path: '/answer',
      message:
        'Proofread this question as an expert. Work out the answer for yourself, using the facts given, and correct the one given if it is wrong. No other option may also be right.',
    },
    EXPLANATION,
    UNCHANGED,
  ],
  cloze: [
    {
      path: '/blanks',
      message:
        'Read the text once with each accepted answer in its gap. Remove an answer only if the text is then false, or its code would not run. Keep all others, synonyms and other spellings included, and add none.',
    },
    EXPLANATION,
    UNCHANGED,
  ],
  parsons: [ORDERED, IMPORTS, UNCHANGED],
};

/** The most characters a request takes in one issue, and issues in all. */
const ISSUE_CHARS = 300;
const ISSUES = 20;

/** The code with its line numbers: models count badly, and skip blank lines. */
function numbered(code: string): Look[] {
  const looks: Look[] = [];
  let message = 'The lines, numbered:';
  code.split('\n').forEach((line, i) => {
    if (!line.trim()) return;
    const next = `\n${i + 1}: ${line}`.slice(0, 200);
    if (message.length + next.length > ISSUE_CHARS) {
      looks.push({ path: '/code', message });
      message = 'More lines:';
    }
    message += next;
  });
  return [...looks, { path: '/code', message }];
}

const walkthrough = ({ code }: BlockOf<'code-walkthrough'>): Look[] => [
  {
    path: '/code',
    message:
      'Proofread this code as an expert, using the facts given. Correct a name or signature that does not exist.',
  },
  IMPORTS,
  {
    path: '/steps',
    message:
      'Each step must point at the line its narration is about. Check every "from" and "to" against the numbered lines below, and correct those that are off.',
  },
  UNCHANGED,
  ...numbered(code),
];

/**
 * What to look at again before a learner sees a block, or null when a second
 * look isn't worth a call. Small models write good questions with a wrong
 * key, invent import paths and miscount lines; asked to look again, the big
 * one found these on real lessons and left what was right alone.
 */
export function proofreadingOf(block: Block): readonly Look[] | null {
  if (block.kind === 'code-walkthrough') {
    const looks = walkthrough(block);
    return looks.length <= ISSUES ? looks : null;
  }
  if (block.kind === 'predict-output') {
    // What the app runs, it prints itself.
    return block.mode === 'given' ? [OUTPUT, IMPORTS, UNCHANGED] : null;
  }
  return PROOFREAD[block.kind] ?? null;
}

/**
 * Whether a proofread block followed what it was told. When the big model is
 * busy a small one answers, and it was seen numbering the options, wrongly,
 * where the block it was given had them right.
 */
export function isTrusted(block: Block): boolean {
  return !(
    'explanation' in block && /\boptions?\s*\d/i.test(block.explanation ?? '')
  );
}
