// The study plan (ADR-0059): 42 skills, the four phases most of them are
// studied in, their gates and their milestones.
//
// Everything the learner enters is kept by number: sessions, estimates and
// "done" by a skill's number, ticks by the position of a milestone or of a
// gate check. So a number never changes hands: a new skill, milestone or
// check goes at the end, and one whose meaning changes is retired and
// replaced. plan.spec.ts holds the numbers of the plan before this one.
//
// This is the plan as built. What the learner made of it (ADR-0075), a skill
// moved, added or parked, and of its phases (ADR-0076), is in the tracker:
// ask tracks.ts and phases.ts, not this file, which phases there are, which
// one a skill is in and what comes after it.

/** The phases the plan was built with. */
export type PhaseNumber = 1 | 2 | 3 | 4;

/** What a phase's records are kept by: a PhaseNumber, or an own phase's. */
export type PhaseId = number;

/**
 * How a skill takes part in the plan:
 * - `plan`: studied in its phase, and counted in the hours and the dates;
 * - `weekly`: practised every week beside the plan, in no phase's hours;
 * - `parked`: out of the totals and the dates, with everything entered for
 *   it kept, until the learner brings it back.
 */
export type SkillTrack = 'plan' | 'weekly' | 'parked';

export interface Skill {
  readonly n: number;
  readonly name: string;
  /**
   * Its phase. For a parked skill, the one it comes back in: the last, so
   * bringing one back never delays an earlier gate.
   */
  readonly phase: PhaseId;
  /**
   * The planned hours, before any estimate the learner sets. For a weekly
   * skill, its hours in a full week of the search.
   */
  readonly hours: number;
  /** The plan's own choice; the learner can park a skill or bring it back. */
  readonly track: SkillTrack;
  /** The learner added it (ADR-0075). */
  readonly own?: true;
}

export interface GateCheck {
  readonly text: string;
  /**
   * The skill it shows. The check goes where the skill goes: to the gate of
   * the phase it's in, and out of sight while it's parked.
   */
  readonly skill?: number;
  /** Its own date, `YYYY-MM-DD`, when it's due before the gate. */
  readonly by?: string;
  /** No longer asked for: shown only to a learner who ticked it. */
  readonly retired?: true;
}

export interface Phase {
  readonly n: PhaseNumber;
  readonly name: string;
  /** The gate's target date, `YYYY-MM-DD`. */
  readonly gate: string;
  /** Append only: a tick is kept by `phase-index`. */
  readonly checks: readonly GateCheck[];
}

export interface Milestone {
  readonly skill: number;
  readonly text: string;
  /** Its own date, `YYYY-MM-DD`, when it's due before the skill ends. */
  readonly by?: string;
  /** No longer asked for: shown only to a learner who ticked it. */
  readonly retired?: true;
}

const inPlan = (
  n: number,
  name: string,
  phase: PhaseNumber,
  hours: number,
): Skill => ({ n, name, phase, hours, track: 'plan' });
const parked = (n: number, name: string, hours: number): Skill => ({
  n,
  name,
  phase: 4,
  hours,
  track: 'parked',
});
const weekly = (n: number, name: string, hours: number): Skill => ({
  n,
  name,
  phase: 1,
  hours,
  track: 'weekly',
});

/** By number, never renumbered: new skills go at the end. */
export const SKILLS: readonly Skill[] = [
  inPlan(1, 'Python for backend', 3, 30),
  parked(2, 'FastAPI and REST design', 20),
  inPlan(3, 'SQL and PostgreSQL', 1, 20),
  inPlan(4, 'Docker and Compose', 2, 15),
  parked(5, 'Reviewing AI-written code', 15),
  parked(6, 'Testing: pytest, Playwright', 30),
  inPlan(7, 'Auth and web security', 4, 40),
  parked(8, 'CI and deployment to a VPS', 20),
  parked(9, 'LLM API basics', 25),
  parked(10, 'RAG', 50),
  parked(11, 'Evals', 35),
  parked(12, 'Tracing, cost and latency', 20),
  parked(13, 'LLM security', 15),
  inPlan(14, 'Java and Spring Boot', 1, 85),
  parked(15, 'Angular streaming interface', 15),
  inPlan(16, 'Agents and tool use', 3, 30),
  inPlan(17, 'MCP servers', 4, 10),
  parked(18, 'n8n automation', 10),
  inPlan(19, 'Queues and messaging', 4, 15),
  inPlan(20, 'System design in depth', 4, 30),
  inPlan(21, 'Cloud: Azure basics', 3, 20),
  parked(22, 'Client communication', 10),
  parked(23, 'SAP business basics', 20),
  parked(24, 'CAP with Node.js and TypeScript', 35),
  parked(25, 'Fiori elements on OData V4', 25),
  parked(26, 'SAPUI5 freestyle in TypeScript', 20),
  parked(27, 'ABAP with ABAP Cloud rules', 45),
  parked(28, 'ABAP Dictionary and CDS', 30),
  parked(29, 'RAP', 50),
  parked(30, 'Clean core extensibility', 15),
  parked(31, 'BTP basics', 20),
  parked(32, 'SAP AI on BTP', 15),
  parked(33, 'SAP APIs and integration', 10),
  parked(34, 'C_ABAPD exam preparation', 15),
  inPlan(35, 'System design fundamentals', 3, 15),
  inPlan(36, 'Angular and TypeScript by hand', 1, 15),
  inPlan(37, 'Tests and CI/CD', 2, 15),
  inPlan(38, 'Shop app, end to end', 2, 45),
  inPlan(39, 'React', 4, 25),
  weekly(40, 'French and English for interviews', 2),
  weekly(41, 'Interview practice', 2),
  weekly(42, 'Applications and contacts', 4),
];

/** The plan's own order, by phase: what companies ask for first, first. */
const PLAN_ORDER: Readonly<Record<PhaseNumber, readonly number[]>> = {
  1: [36, 14, 3],
  2: [4, 37, 38],
  3: [1, 16, 21, 35],
  4: [39, 7, 19, 20, 17],
};

/**
 * The order the plan studies its skills in, before the learner changes it. Parked ones follow by number, where
 * they take their place again when they're brought back; the weekly ones,
 * which have no turn, come last.
 */
export const STUDY_ORDER: readonly Skill[] = [
  ...Object.values(PLAN_ORDER)
    .flat()
    .map((n) => SKILLS[n - 1]),
  ...SKILLS.filter((s) => s.track === 'parked'),
  ...SKILLS.filter((s) => s.track === 'weekly'),
];

/**
 * The numbers of the skills a learner adds (ADR-0075): far above the plan's,
 * which grow by one, and drawn at random, so that two devices offline never
 * give the same one.
 */
export const OWN_FIRST = 100_000;
export const OWN_LAST = 999_999;

/** Whether a number can be a learner's own skill. */
export function isOwnSkill(n: number): boolean {
  return Number.isInteger(n) && n >= OWN_FIRST && n <= OWN_LAST;
}

/**
 * The numbers of the phases a learner adds (ADR-0076), drawn at random like
 * their skills'.
 */
export const OWN_PHASE_FIRST = 10_000;
export const OWN_PHASE_LAST = 99_999;

/** Whether a number can be a learner's own phase. */
export function isOwnPhase(n: number): boolean {
  return Number.isInteger(n) && n >= OWN_PHASE_FIRST && n <= OWN_PHASE_LAST;
}

/** Whether a number can be a phase: the plan's or the learner's own. */
export function isPhaseId(n: unknown): n is PhaseId {
  return PHASES.some((phase) => phase.n === n) || isOwnPhase(n as number);
}

/** Whether a number can be a skill: the plan's or the learner's own. */
export function isSkillNumber(n: unknown): n is number {
  return (
    Number.isInteger(n) &&
    (((n as number) >= 1 && (n as number) <= SKILLS.length) ||
      isOwnSkill(n as number))
  );
}

/**
 * The version of the plan. Dates a learner recalculated carry it, so dates
 * counted for an earlier plan are never taken for this one's.
 */
export const PLAN_VERSION = 2;

const retired = (text: string): GateCheck => ({ text, retired: true });

export const PHASES: readonly Phase[] = [
  {
    n: 1,
    name: 'Hireable core',
    gate: '2027-03-14',
    checks: [
      {
        skill: 14,
        text: 'Without AI, in 90 minutes, add an endpoint with a migration, a test and an access check',
      },
      retired('CI is green on every push and the service is live behind HTTPS'),
      { text: 'Explain every file in a 15-minute recorded walkthrough' },
      {
        skill: 14,
        text: 'An API with login, roles, SQL and tests, built without AI',
      },
      {
        skill: 42,
        text: 'At least 40 applications sent, and every reply logged',
        by: '2027-03-07',
      },
    ],
  },
  {
    n: 2,
    name: 'Proof',
    gate: '2027-04-11',
    checks: [
      retired(
        'Eval report on at least 50 questions, with before-and-after scores for two changes',
      ),
      retired(
        'A prompt-injection test set runs, and the README lists what it still fails',
      ),
      retired('App live, README explains the architecture, 3-minute video'),
      retired(
        'Without AI, in 90 minutes, add a secured endpoint to the Spring Boot gateway with a test',
      ),
      {
        skill: 38,
        text: 'Shop app live behind HTTPS, with a README on its architecture and a 3-minute video',
      },
      {
        skill: 37,
        text: 'The Angular and Java tests run on every push, and are green',
      },
    ],
  },
  {
    n: 3,
    name: 'AI edge',
    gate: '2027-05-16',
    checks: [
      retired(
        'Three projects public, each with a README, a live link and a test or eval report',
      ),
      retired('At least 40 applications sent and every reply logged'),
      {
        skill: 35,
        text: 'Sketch a system design aloud in 30 minutes and name its first failure',
      },
      {
        skill: 16,
        text: 'The agent works in the live shop app, with a loop cap, a spend cap and your approval before it writes',
      },
      {
        skill: 16,
        text: 'Prompt-injection tests run on the agent, and the README says what still gets through',
      },
    ],
  },
  {
    n: 4,
    name: 'Stronger in the job',
    gate: '2027-08-22',
    checks: [
      retired(
        'SAP project public with a README, a demo video and the extension type of every part',
      ),
      retired(
        'Without AI, in 90 minutes, add a field end to end: CDS, a RAP validation and its Fiori annotation',
      ),
      retired('C_ABAPD passed, or the retake booked within 4 weeks'),
      retired('At least 15 SAP-specific applications sent'),
      {
        skill: 39,
        text: 'A shop screen rebuilt in React, with the same tests',
      },
      {
        skill: 19,
        text: 'Slow work in the shop app runs on a queue, with retries',
      },
      {
        skill: 20,
        text: 'Explain a real design in ten minutes, down to what fails first',
      },
    ],
  },
];

/**
 * Append only: a tick is kept by the milestone's index. The first 47 are the
 * plan's before ADR-0059.
 */
export const MILESTONES: readonly Milestone[] = [
  {
    skill: 1,
    text: 'Webhook classifier typed end to end and passing a type checker',
    retired: true,
  },
  {
    skill: 2,
    text: 'API with one error shape, pagination and an idempotency key',
  },
  { skill: 3, text: 'Schema, migrations and 10 queries written by hand' },
  { skill: 3, text: 'A slow query fixed with an index, shown in EXPLAIN' },
  { skill: 4, text: 'App and database run in Compose' },
  { skill: 5, text: 'First bug-log entries' },
  { skill: 6, text: 'API tests running against a real Postgres' },
  { skill: 6, text: 'One Playwright test' },
  { skill: 7, text: 'Password hashing and JWT login', retired: true },
  {
    skill: 7,
    text: 'OAuth2 login, role checks, Bandit and Semgrep findings fixed',
    retired: true,
  },
  { skill: 8, text: 'Live on a VPS behind HTTPS with green CI' },
  {
    skill: 9,
    text: 'Structured output, tool calling and streaming, with cost per request logged',
  },
  {
    skill: 10,
    text: 'Document set, two chunking strategies compared, pgvector index',
  },
  {
    skill: 10,
    text: 'Hybrid search, a reranker, and 30 to 50 questions you can check',
  },
  { skill: 11, text: 'Eval set of 50 cases scored with recall@k and MRR' },
  { skill: 11, text: 'Judge calibrated on 30 human-labeled cases' },
  { skill: 12, text: 'Traces on every call, with spend limits' },
  { skill: 13, text: 'Injection test set inside the evals' },
  {
    skill: 14,
    text: 'Java basics: 20 small exercises on collections, streams, records and exceptions, solved without AI',
  },
  {
    skill: 15,
    text: 'Live assistant, eval report in the README, 3-minute video',
  },
  {
    skill: 16,
    text: 'Agent on raw API calls with loop cap, spend cap and traces',
  },
  { skill: 17, text: 'MCP server with approval on writes' },
  { skill: 18, text: 'Three n8n workflows' },
  { skill: 19, text: 'Webhook processing on a queue with retries' },
  { skill: 20, text: 'Eight system designs drawn' },
  {
    skill: 21,
    text: 'Phase 2 app on one cloud with a budget alert',
    retired: true,
  },
  {
    skill: 22,
    text: 'One design note per project, and the three READMEs polished',
  },
  {
    skill: 23,
    text: 'Order-to-cash and procure-to-pay explained in your own words',
  },
  {
    skill: 24,
    text: 'CAP service with a domain model, handlers, auth annotations and tests',
  },
  {
    skill: 25,
    text: 'List report and object page on your CAP service, with draft editing',
  },
  {
    skill: 26,
    text: 'One freestyle UI5 screen in TypeScript with routing and a test',
  },
  {
    skill: 27,
    text: 'Ten small ABAP exercises solved without AI, plus unit tests and the debugger',
  },
  { skill: 28, text: 'CDS view entities with associations and access control' },
  {
    skill: 29,
    text: 'Managed RAP business object with draft and a service binding',
  },
  {
    skill: 29,
    text: 'Validations, determinations, an action and a Fiori elements UI on RAP',
  },
  {
    skill: 30,
    text: 'ATC checks clean, extension type of every part written down',
  },
  { skill: 31, text: 'CAP app on BTP with role collections' },
  {
    skill: 32,
    text: 'Requests classified through the generative AI hub, Phase 2 evals rerun',
  },
  { skill: 33, text: 'One released S/4HANA API called through a destination' },
  { skill: 34, text: 'Two timed practice tasks, then C_ABAPD taken' },
  {
    skill: 14,
    text: 'JPA entities with a one-to-many relation, and one N+1 query found and fixed',
  },
  { skill: 14, text: 'One Testcontainers test against a real Postgres' },
  {
    skill: 14,
    text: 'Spring Boot gateway: JWT auth, rate limits, streaming proxy to the Python service, and tests',
    retired: true,
  },
  {
    skill: 35,
    text: 'Foundations, Scaling and Data & Storage of your System Design course, with their practice quizzes',
  },
  {
    skill: 35,
    text: 'Your phase 1 API sized on paper: requests a second, storage a year, and its first bottleneck',
  },
  { skill: 35, text: 'Two Design Lab challenges passed' },
  {
    skill: 20,
    text: 'The rest of your System Design course: Communication, Reliability, Architecture, Security, Shipping and the case studies',
  },
  {
    skill: 36,
    text: 'Ten small tasks from an empty file, without AI: a typed list with a search box, a form with validation, a request with its loading and error states, and so on',
  },
  { skill: 36, text: 'One component written test first' },
  {
    skill: 14,
    text: 'An API with a database and its tests, no login yet',
    by: '2027-01-31',
  },
  {
    skill: 14,
    text: 'Login with Spring Security: hashed passwords, JWT and roles, with a test for every rule',
  },
  {
    skill: 37,
    text: 'Angular tests, Java tests and one end-to-end test run on every push',
  },
  {
    skill: 37,
    text: 'The pipeline builds the image, and stops when a test fails',
  },
  {
    skill: 38,
    text: 'Products, cart and orders work from the screen to the database',
  },
  {
    skill: 38,
    text: 'Live with test payments, a README and a 3-minute video',
  },
  {
    skill: 1,
    text: 'A typed FastAPI service that passes a type checker and its pytest tests',
  },
  { skill: 16, text: 'The agent in the shop app asks before it writes' },
  { skill: 21, text: 'Shop app on Azure with a budget alert' },
  { skill: 39, text: 'One shop screen in React, with the same tests' },
  {
    skill: 41,
    text: 'Five answers about your own projects, told aloud in French and in English',
  },
  { skill: 42, text: 'A one-page CV in French and in English' },
  {
    skill: 7,
    text: 'OAuth2 login in the shop app, and every scanner finding fixed or explained',
  },
];

/** Skills kept even when the plan runs late: a job needs them. */
export const NEVER_DROP: readonly number[] = [36, 14, 3, 37, 38, 7];
/** Skills to drop first when it does. */
export const DROP_FIRST: readonly number[] = [17, 19, 39];

/**
 * Where an application stands. `ready` (the CV is made, nothing is sent yet)
 * and `replied` came with ADR-0063: an earlier version reads both as
 * `applied`.
 */
export type ApplicationStatus =
  | 'ready'
  | 'applied'
  | 'replied'
  | 'interview'
  | 'offer'
  | 'rejected'
  | 'noreply';
export const APPLICATION_STATUSES: readonly {
  readonly id: ApplicationStatus;
  readonly label: string;
}[] = [
  { id: 'ready', label: 'Ready to send' },
  { id: 'applied', label: 'Sent' },
  { id: 'replied', label: 'Got a reply' },
  { id: 'interview', label: 'Interview' },
  { id: 'offer', label: 'Offer' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'noreply', label: 'No reply' },
];

export type Channel = 'board' | 'site' | 'referral' | 'direct';
export const CHANNELS: Readonly<Record<Channel, string>> = {
  board: 'Job board',
  site: "Employer's site",
  referral: 'Referral',
  direct: 'Direct message',
};

/** Mon to Sun, the order of `Settings.days`. */
export const DAY_NAMES = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
] as const;

/** A skill of the plan as built, by its number. */
export function skill(n: number): Skill {
  const found = SKILLS[n - 1];
  if (!found || found.n !== n) throw new RangeError(`No skill #${n}`);
  return found;
}
