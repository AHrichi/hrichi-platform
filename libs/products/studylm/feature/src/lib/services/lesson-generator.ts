import {
  type Block,
  buildGenerateRequest,
  CHECK_KINDS,
  type GenerateRequest,
  type GenerateResponse,
  type GenerateTask,
  type Issue,
  type Lesson,
  type LessonOutline,
  LIMITS,
  type SelfExplainFeedback,
  shortenToFit,
  SPEC_VERSION,
  type TaskInput,
  validateBlock,
  validateFeedback,
  validateLesson,
  validateOutline,
  type ValidationResult,
} from '@ah/products/studylm/lessons';
import { isTrusted, proofreadingOf, runFault } from './block-review';
import { withRealImports } from './real-imports';

/** Sends one request to the workflow. Rejects on a network or HTTP failure. */
export type AskWorkflow = (
  request: GenerateRequest,
  signal: AbortSignal,
) => Promise<GenerateResponse>;

/** A generation failure the learner can act on. */
export class LessonGenerationError extends Error {
  override readonly name = 'LessonGenerationError';

  constructor(
    message: string,
    /** The models were busy, so the same request may work later. */
    readonly passes = false,
    /** It was the official pages that couldn't be read (`whenPagesOpen`). */
    readonly pagesBusy = false,
  ) {
    super(message);
  }
}

export interface LessonTopic {
  subject: string;
  sectionTitle: string;
  sectionSummary: string;
  subtopics: readonly string[];
  tier: Lesson['tier'];
  /** Official pages to read before planning (ADR-0062). */
  pages?: readonly string[];
  /** Write without the pages when they can't be read, instead of failing. */
  fromMemory?: boolean;
}

type PlannedBlock = LessonOutline['sections'][number]['blocks'][number];

/** A lesson's plan, and what the official pages say for its blocks. */
export interface LessonPlan {
  outline: LessonOutline;
  provider: string;
  /**
   * What the pages say, for every block: the models that write the blocks
   * can't open them. Missing on lessons written before ADR-0062, and empty
   * when no page could be read: then the AI writes from memory.
   */
  facts?: string[];
  /** The pages the facts are from. */
  readPages?: string[];
}

/** Where a planned block stands while the lesson is written. */
export type BlockStatus =
  | { state: 'pending' }
  | { state: 'writing' }
  | { state: 'ready'; block: Block; repaired: boolean }
  | { state: 'skipped'; reason: string };

/** A lesson as it is being written, and once it is done. */
export interface LessonDraft extends LessonPlan {
  /** The roadmap section's tier; the outline doesn't carry one. */
  tier: Lesson['tier'];
  blocks: Record<string, BlockStatus>;
}

/** Fewer checks than this and the learner only reads. */
const MIN_CHECKS = 2;

/**
 * The plan, with practice in it: when the AI planned too few checks, a last
 * section asks a question on each objective.
 */
export function withPractice(outline: LessonOutline): LessonOutline {
  const { sections, objectives } = outline;
  const checks = sections
    .flatMap((section) => section.blocks)
    .filter((b) => (CHECK_KINDS as readonly string[]).includes(b.kind)).length;
  if (checks >= MIN_CHECKS || sections.length >= LIMITS.sections) {
    return outline;
  }
  const taken = new Set(
    sections.flatMap((s) => [s.id, ...s.blocks.map((b) => b.id)]),
  );
  const free = (id: string): string => (taken.has(id) ? free(`${id}-2`) : id);
  return {
    ...outline,
    sections: [
      ...sections,
      {
        id: free('check-yourself'),
        title: 'Check yourself',
        intent: 'recap',
        blocks: objectives.slice(0, 3).map((objective, i) => ({
          id: free(`check-${i + 1}`),
          kind: 'quiz',
          brief: clip(
            `Have the learner use what the lesson taught for this goal, on a short example: ${objective}`,
            240,
          ),
        })),
      },
    ],
  };
}

/** One worker per lane, so blocks written side by side use different models. */
const MAX_CONCURRENT = 2;
/**
 * When every model in the workflow failed, which on free tiers usually
 * means their per-minute token budgets ran out, a call waits this long and
 * tries again. The second wait outlasts any per-minute budget, so a busy
 * moment doesn't leave a hole in the lesson.
 */
export const BUSY_RETRIES_MS = [20_000, 60_000] as const;

/** Waits, unless the signal aborts first. */
export type Pause = (ms: number, signal: AbortSignal) => Promise<void>;

export const pauseFor: Pause = (ms, signal) =>
  new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true },
    );
  });

/**
 * Writes a lesson in stages (ADR-0021): an outline, then each block against
 * its own small schema, then at most one repair per block, and a second look
 * at every question and code walkthrough. Every reply goes through the validators; a block that still fails is skipped and says why,
 * never filled in.
 */
export class LessonGenerator {
  constructor(
    private readonly ask: AskWorkflow,
    private readonly pause: Pause = pauseFor,
  ) {}

  async outline(topic: LessonTopic, signal: AbortSignal): Promise<LessonPlan> {
    const plan = () =>
      this.call(
        'lesson-outline',
        {
          subject: clip(topic.subject, 120),
          sectionTitle: clip(topic.sectionTitle, 120),
          sectionSummary: clip(topic.sectionSummary || topic.sectionTitle, 600),
          subtopics: topic.subtopics.slice(0, 8).map((s) => clip(s, 80)),
          tier: topic.tier,
          minutes: 15,
          ...(topic.pages?.length ? { pages: [...topic.pages] } : {}),
        },
        signal,
        topic.pages?.length && !topic.fromMemory ? { waitForPages: true } : {},
      );
    let reply = await plan();
    let checked = checkOrShorten(reply.data, validateOutline);
    if (!checked.ok) {
      // Without a plan there is no lesson, so a bad one is worth one more call.
      reply = await plan();
      checked = checkOrShorten(reply.data, validateOutline);
    }
    if (!checked.ok) {
      throw new LessonGenerationError(
        `The AI's lesson plan didn't pass the checks: ${firstIssue(checked) || 'unknown problem'}`,
      );
    }
    const facts = (reply.facts ?? [])
      .filter((fact) => typeof fact === 'string' && fact.trim() !== '')
      .slice(0, LIMITS.facts)
      .map((fact) => clip(fact.trim(), LIMITS.factChars));
    return {
      outline: withPractice(checked.value),
      provider: reply.provider,
      facts,
      // Without facts the blocks know nothing of the pages, so none is named.
      readPages: facts.length ? (reply.readPages ?? []) : [],
    };
  }

  /** Writes every planned block, reporting each change through `update`. */
  async write(
    plan: LessonPlan,
    tier: Lesson['tier'],
    signal: AbortSignal,
    update: (draft: LessonDraft) => void,
  ): Promise<LessonDraft> {
    const { outline } = plan;
    const draft: LessonDraft = {
      ...plan,
      tier,
      blocks: Object.fromEntries(
        outline.sections.flatMap((s) =>
          s.blocks.map((b) => [b.id, { state: 'pending' } as BlockStatus]),
        ),
      ),
    };
    const publish = () => update({ ...draft, blocks: { ...draft.blocks } });
    publish();
    const queue = outline.sections.flatMap((section) =>
      section.blocks.map((planned) => ({ section, planned })),
    );
    const worker = async (lane: 0 | 1) => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        signal.throwIfAborted();
        draft.blocks[next.planned.id] = { state: 'writing' };
        publish();
        draft.blocks[next.planned.id] = await this.block(
          draft,
          next.section,
          next.planned,
          signal,
          lane,
        );
        publish();
      }
    };
    await Promise.all(
      Array.from({ length: MAX_CONCURRENT }, (_, i) => worker(i ? 1 : 0)),
    );
    return draft;
  }

  /** One block: written, checked, and repaired once if it needs it. */
  async block(
    { outline, tier, facts }: Pick<LessonDraft, 'outline' | 'tier' | 'facts'>,
    section: LessonOutline['sections'][number],
    planned: PlannedBlock,
    signal: AbortSignal,
    lane: 0 | 1 = 0,
  ): Promise<BlockStatus> {
    const checks = section.blocks
      .filter((b) => (CHECK_KINDS as readonly string[]).includes(b.kind))
      .map((b) => b.id);
    const preceding: string[] = [];
    for (const s of outline.sections) {
      for (const b of s.blocks) {
        if (b.id === planned.id) break;
        if (s.id === section.id) {
          preceding.push(
            clip(
              `Taught before this in this section (${b.kind}): ${b.brief}`,
              240,
            ),
          );
        } else {
          preceding.push(
            clip(`Taught in section "${s.title}" (${b.kind}): ${b.brief}`, 240),
          );
        }
      }
      if (s.id === section.id) break;
    }
    const context: string[] = preceding.slice(-6);
    const following = section.blocks
      .slice(section.blocks.findIndex((b) => b.id === planned.id) + 1)
      .map((b) => clip(`Followed later by (${b.kind}): ${b.brief}`, 240));
    for (const f of following) {
      if (context.length < 8) context.push(f);
    }
    let reply: GenerateResponse;
    try {
      reply = await this.call(
        'lesson-block',
        {
          lessonTitle: clip(outline.title, 120),
          sectionTitle: clip(section.title, 120),
          intent: section.intent,
          tier,
          kind: planned.kind,
          blockId: planned.id,
          brief: planned.brief,
          checks,
          context,
          ...(facts?.length ? { facts } : {}),
        },
        signal,
        { lane },
      );
    } catch (error) {
      if (signal.aborted) throw error;
      return { state: 'skipped', reason: messageOf(error) };
    }
    const first = validateBlock(asBlock(reply.data, planned.id), planned.kind);
    const fault = first.ok ? await runFault(first.value) : null;
    if (first.ok && !fault) {
      const block = await this.proofread(first.value, facts, signal);
      return { state: 'ready', block, repaired: false };
    }

    try {
      const repaired = await this.call(
        'block-repair',
        {
          kind: planned.kind,
          block: (reply.data ?? {}) as Record<string, unknown>,
          issues: fault
            ? [{ path: '/code', message: clip(fault, 300) }]
            : issuesOf(first)
                .slice(0, 20)
                .map((issue) => ({
                  path: clip(issue.path, 200),
                  message: clip(issue.message, 300),
                })),
          ...(facts?.length ? { facts } : {}),
        },
        signal,
      );
      const second = checkOrShorten(
        asBlock(repaired.data, planned.id),
        (data) => validateBlock(data, planned.kind),
      );
      const left = second.ok
        ? await runFault(second.value)
        : firstIssue(second);
      if (second.ok && !left) {
        const block = await this.proofread(second.value, facts, signal);
        return { state: 'ready', block, repaired: true };
      }
      return {
        state: 'skipped',
        reason: `It still failed the checks after a repair: ${left}`,
      };
    } catch (error) {
      if (signal.aborted) throw error;
      return { state: 'skipped', reason: messageOf(error) };
    }
  }

  /**
   * A question or walkthrough after a second look. One try: when the models
   * are busy or the reply doesn't fit, the block stays as it was.
   */
  private async proofread(
    block: Block,
    facts: readonly string[] | undefined,
    signal: AbortSignal,
  ): Promise<Block> {
    const issues = proofreadingOf(block);
    if (!issues) return block;
    const request = buildGenerateRequest('block-repair', {
      kind: block.kind,
      block: { ...block },
      issues: [...issues],
      ...(facts?.length ? { facts: [...facts] } : {}),
    });
    if (!request.ok) return block;
    try {
      const reply = await this.ask(request.value as GenerateRequest, signal);
      const checked = checkOrShorten(asBlock(reply.data, block.id), (data) =>
        validateBlock(data, block.kind),
      );
      return reply.success && checked.ok && isTrusted(checked.value)
        ? checked.value
        : block;
    } catch (error) {
      if (signal.aborted) throw error;
      return block;
    }
  }

  /** Marks a learner's self-explanation against the rubric. */
  async feedback(
    input: TaskInput<'self-explain-feedback'>,
    signal: AbortSignal,
  ): Promise<SelfExplainFeedback> {
    const reply = await this.call('self-explain-feedback', input, signal);
    const checked = validateFeedback(reply.data);
    if (!checked.ok) {
      throw new LessonGenerationError(
        "The AI's feedback didn't pass the checks; try again.",
      );
    }
    return checked.value;
  }

  private async call<T extends GenerateTask>(
    task: T,
    input: TaskInput<T>,
    signal: AbortSignal,
    { lane, ...options }: Pick<GenerateRequest, 'lane' | 'waitForPages'> = {},
  ): Promise<GenerateResponse> {
    const checked = buildGenerateRequest(task, input, lane);
    if (!checked.ok) {
      throw new LessonGenerationError(
        `StudyLM built a request the workflow would refuse: ${firstIssue(checked)}`,
      );
    }
    const request = { ...checked.value, ...options } as GenerateRequest;
    let reply = await this.ask(request, signal);
    for (const wait of BUSY_RETRIES_MS) {
      if (reply.code !== 'AI_FAILOVER_EXHAUSTED') break;
      await this.pause(wait, signal);
      reply = await this.ask(request, signal);
    }
    if (reply.code === 'SPEC_MISMATCH') {
      throw new LessonGenerationError(
        `Your n8n workflow serves lesson format ${reply.specVersion}; StudyLM uses ${SPEC_VERSION}. Re-import tools/scripts/studylm_workflow.json into n8n.`,
      );
    }
    if (!reply.success || reply.code !== 'OK') {
      throw new LessonGenerationError(
        reply.message ??
          (reply.code === 'AI_FAILOVER_EXHAUSTED'
            ? 'The free AI models are busy. Try again in a few minutes.'
            : `The workflow answered ${reply.code}.`),
        reply.code === 'AI_FAILOVER_EXHAUSTED' || reply.code === 'PAGES_BUSY',
        reply.code === 'PAGES_BUSY',
      );
    }
    return reply;
  }
}

/**
 * The lesson from an outline and its finished blocks. Skipped blocks are
 * left out, and links the lesson's checks reject are cleared rather than
 * failing the whole lesson: a pauseFor with no check, a reveal with no visual.
 */
export function assembleLesson(
  id: string,
  sectionId: string,
  draft: LessonDraft,
): Lesson {
  const { outline } = draft;
  const ready = (planned: PlannedBlock) => {
    const status = draft.blocks[planned.id];
    return status?.state === 'ready' ? [structuredClone(status.block)] : [];
  };
  const lesson: Lesson = {
    specVersion: SPEC_VERSION,
    id,
    sectionId,
    title: outline.title,
    tier: draft.tier,
    minutes: outline.minutes,
    objectives: outline.objectives,
    sections: outline.sections
      .map((section) => ({
        id: section.id,
        title: section.title,
        intent: section.intent,
        blocks: section.blocks.flatMap(ready),
      }))
      .filter((section) => section.blocks.length > 0),
    cards: outline.cards,
  };
  const blockIds = new Set(
    lesson.sections.flatMap((s) => s.blocks.map((b) => b.id)),
  );
  for (const section of lesson.sections) {
    const checks = new Set(
      section.blocks
        .filter((b) => (CHECK_KINDS as readonly string[]).includes(b.kind))
        .map((b) => b.id),
    );
    for (const block of section.blocks) {
      const steps =
        (block as { steps?: { pauseFor: string | null }[] }).steps ?? [];
      for (const step of steps) {
        if (step.pauseFor && !checks.has(step.pauseFor)) step.pauseFor = null;
      }
      if (
        block.kind === 'predict' &&
        block.reveal &&
        !blockIds.has(block.reveal.block)
      ) {
        block.reveal = null;
      }
    }
  }
  const checked = validateLesson(lesson);
  return checked.ok ? checked.value : lesson;
}

/** A lesson id from the subject and section: known before it is written. */
export function lessonIdFor(subjectId: string, sectionId: string): string {
  let hash = 2166136261;
  for (const ch of `${subjectId}\u0000${sectionId}`) {
    hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  }
  return `gen-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

/** A roadmap section id in the format's id shape (lowercase, ≤ 32 chars). */
export function formatId(raw: string): string {
  const slug = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `s-${slug}`.slice(0, 32).replace(/-+$/, '') || 's-section';
}

/**
 * What the AI sent, as the planned block: it sometimes drifts from the id,
 * and invents import paths.
 */
function asBlock(data: unknown, id: string): unknown {
  return data && typeof data === 'object' && !Array.isArray(data)
    ? { ...(withRealImports(data) as object), id }
    : data;
}

/** A result's issues; written so it narrows without strict null checks too. */
/** What the checks say, or, if only long texts fail them, of it shortened. */
function checkOrShorten<T>(
  data: unknown,
  validate: (data: unknown) => ValidationResult<T>,
): ValidationResult<T> {
  const checked = validate(data);
  if (checked.ok) return checked;
  const shorter = validate(shortenToFit(data, issuesOf(checked)));
  return shorter.ok ? shorter : checked;
}

function issuesOf(result: object): Issue[] {
  return 'issues' in result ? (result.issues as Issue[]) : [];
}

function firstIssue(result: object): string {
  return issuesOf(result)[0]?.message ?? '';
}

function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'The request failed.';
}
