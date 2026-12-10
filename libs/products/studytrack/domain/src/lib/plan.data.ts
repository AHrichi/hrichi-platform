// The study plan: 35 skills in four phases, their gates and milestones.
// Ported from the single-page tracker (December 2026). Ticks are stored by
// a milestone's index, so new milestones go at the end of MILESTONES.
// Logs, estimates and ticks are stored by a skill's number, so new skills
// take the next number and go at the end of SKILLS; STUDY_ORDER puts them
// in their phase.

export type PhaseNumber = 1 | 2 | 3 | 4;

export interface Skill {
  readonly n: number;
  readonly name: string;
  readonly phase: PhaseNumber;
  /** The planned hours, before any estimate the learner sets. */
  readonly hours: number;
}

export interface Phase {
  readonly n: PhaseNumber;
  readonly name: string;
  /** The gate's target date, `YYYY-MM-DD`. */
  readonly gate: string;
  readonly checks: readonly string[];
}

export interface Milestone {
  readonly skill: number;
  readonly text: string;
}

export const SKILLS: readonly Skill[] = [
  { n: 1, name: 'Python for backend', phase: 1, hours: 30 },
  { n: 2, name: 'FastAPI and REST design', phase: 1, hours: 20 },
  { n: 3, name: 'SQL and PostgreSQL', phase: 1, hours: 40 },
  { n: 4, name: 'Docker and Compose', phase: 1, hours: 15 },
  { n: 5, name: 'Reviewing AI-written code', phase: 1, hours: 15 },
  { n: 6, name: 'Testing: pytest, Playwright', phase: 1, hours: 30 },
  { n: 7, name: 'Auth and web security', phase: 1, hours: 40 },
  { n: 8, name: 'CI and deployment to a VPS', phase: 1, hours: 20 },
  { n: 9, name: 'LLM API basics', phase: 2, hours: 25 },
  { n: 10, name: 'RAG', phase: 2, hours: 50 },
  { n: 11, name: 'Evals', phase: 2, hours: 35 },
  { n: 12, name: 'Tracing, cost and latency', phase: 2, hours: 20 },
  { n: 13, name: 'LLM security', phase: 2, hours: 15 },
  { n: 14, name: 'Java and Spring Boot gateway', phase: 2, hours: 85 },
  { n: 15, name: 'Angular streaming interface', phase: 2, hours: 15 },
  { n: 16, name: 'Agents and tool use', phase: 3, hours: 30 },
  { n: 17, name: 'MCP servers', phase: 3, hours: 10 },
  { n: 18, name: 'n8n automation', phase: 3, hours: 10 },
  { n: 19, name: 'Redis, queues and jobs', phase: 3, hours: 15 },
  { n: 20, name: 'System design for AI apps', phase: 3, hours: 30 },
  { n: 21, name: 'Cloud: AWS or Azure', phase: 3, hours: 25 },
  { n: 22, name: 'Client communication', phase: 3, hours: 10 },
  { n: 23, name: 'SAP business basics', phase: 4, hours: 20 },
  { n: 24, name: 'CAP with Node.js and TypeScript', phase: 4, hours: 35 },
  { n: 25, name: 'Fiori elements on OData V4', phase: 4, hours: 25 },
  { n: 26, name: 'SAPUI5 freestyle in TypeScript', phase: 4, hours: 20 },
  { n: 27, name: 'ABAP with ABAP Cloud rules', phase: 4, hours: 45 },
  { n: 28, name: 'ABAP Dictionary and CDS', phase: 4, hours: 30 },
  { n: 29, name: 'RAP', phase: 4, hours: 50 },
  { n: 30, name: 'Clean core extensibility', phase: 4, hours: 15 },
  { n: 31, name: 'BTP basics', phase: 4, hours: 20 },
  { n: 32, name: 'SAP AI on BTP', phase: 4, hours: 15 },
  { n: 33, name: 'SAP APIs and integration', phase: 4, hours: 10 },
  { n: 34, name: 'C_ABAPD exam preparation', phase: 4, hours: 15 },
  // Added 2026-12-09: the fundamentals, early, from the owner's own course.
  { n: 35, name: 'System design fundamentals', phase: 1, hours: 15 },
];

/**
 * The order the skills are studied in: phase by phase, and by number within
 * a phase. So #35 comes after #8, at the end of phase 1.
 */
export const STUDY_ORDER: readonly Skill[] = [...SKILLS].sort(
  (a, b) => a.phase - b.phase || a.n - b.n,
);

/** A skill's place in STUDY_ORDER, for sorting. */
export function studyRank(n: number): number {
  return STUDY_ORDER.findIndex((s) => s.n === n);
}

export const PHASES: readonly Phase[] = [
  {
    n: 1,
    name: 'Backend core',
    gate: '2027-01-31',
    checks: [
      'Without AI, in 90 minutes, add an endpoint with a migration, a test and an access check',
      'CI is green on every push and the service is live behind HTTPS',
      'Explain every file in a 15-minute recorded walkthrough',
    ],
  },
  {
    n: 2,
    name: 'LLM apps',
    gate: '2027-04-11',
    checks: [
      'Eval report on at least 50 questions, with before-and-after scores for two changes',
      'A prompt-injection test set runs, and the README lists what it still fails',
      'App live, README explains the architecture, 3-minute video',
      'Without AI, in 90 minutes, add a secured endpoint to the Spring Boot gateway with a test',
    ],
  },
  {
    n: 3,
    name: 'Agents and proof',
    gate: '2027-05-16',
    checks: [
      'Three projects public, each with a README, a live link and a test or eval report',
      'At least 40 applications sent and every reply logged',
      'Sketch a system design aloud in 30 minutes and name its first failure',
    ],
  },
  {
    n: 4,
    name: 'SAP technical',
    gate: '2027-08-22',
    checks: [
      'SAP project public with a README, a demo video and the extension type of every part',
      'Without AI, in 90 minutes, add a field end to end: CDS, a RAP validation and its Fiori annotation',
      'C_ABAPD passed, or the retake booked within 4 weeks',
      'At least 15 SAP-specific applications sent',
    ],
  },
];

/** Append only: a tick is kept by the milestone's index. */
export const MILESTONES: readonly Milestone[] = [
  {
    skill: 1,
    text: 'Webhook classifier typed end to end and passing a type checker',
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
  { skill: 7, text: 'Password hashing and JWT login' },
  {
    skill: 7,
    text: 'OAuth2 login, role checks, Bandit and Semgrep findings fixed',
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
  { skill: 21, text: 'Phase 2 app on one cloud with a budget alert' },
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
];

/** Skills kept even when the plan runs late. */
export const NEVER_DROP: readonly number[] = [7, 11, 13, 20, 29, 30, 35];
/** Skills to drop first when it does. */
export const DROP_FIRST: readonly number[] = [18, 19, 32, 33];

export type ApplicationStatus =
  'applied' | 'interview' | 'offer' | 'rejected' | 'noreply';
export const APPLICATION_STATUSES: readonly {
  readonly id: ApplicationStatus;
  readonly label: string;
}[] = [
  { id: 'applied', label: 'Applied' },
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

export function skill(n: number): Skill {
  const found = SKILLS[n - 1];
  if (!found || found.n !== n) throw new RangeError(`No skill #${n}`);
  return found;
}

export function phaseOf(n: number): Phase {
  return PHASES[skill(n).phase - 1];
}
