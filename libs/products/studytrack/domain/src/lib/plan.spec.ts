import { parseDay, weekday } from './dates';
import { baseHours } from './hours';
import {
  DROP_FIRST,
  MILESTONES,
  NEVER_DROP,
  PHASES,
  skill,
  SKILLS,
  STUDY_ORDER,
} from './plan.data';
import { MATERIAL_BY_ID } from './materials.data';

/**
 * The numbers of the plan before ADR-0059, copied from it. What learners
 * logged and ticked is kept by these numbers, so they never change hands:
 * if a test here fails, add the new item at the end instead.
 */
const SUBJECTS_BEFORE: readonly string[] = [
  'Python',
  'FastAPI',
  'SQL',
  'Docker',
  'Reviewing',
  'Testing',
  'Auth',
  'CI and',
  'LLM API',
  'RAG',
  'Evals',
  'Tracing',
  'LLM security',
  'Java',
  'Angular',
  'Agents',
  'MCP',
  'n8n',
  'Queues',
  'System design in',
  'Cloud',
  'Client',
  'SAP business',
  'CAP',
  'Fiori',
  'SAPUI5',
  'ABAP with',
  'ABAP Dictionary',
  'RAP',
  'Clean',
  'BTP',
  'SAP AI',
  'SAP APIs',
  'C_ABAPD',
  'System design fundamentals',
];
/** Each milestone's skill, and how its text starts. */
const MILESTONES_BEFORE: readonly (readonly [skill: number, text: string])[] = [
  [1, 'Webhook classifier typed end to end '],
  [2, 'API with one error shape, pagination'],
  [3, 'Schema, migrations and 10 queries wr'],
  [3, 'A slow query fixed with an index, sh'],
  [4, 'App and database run in Compose'],
  [5, 'First bug-log entries'],
  [6, 'API tests running against a real Pos'],
  [6, 'One Playwright test'],
  [7, 'Password hashing and JWT login'],
  [7, 'OAuth2 login, role checks, Bandit an'],
  [8, 'Live on a VPS behind HTTPS with gree'],
  [9, 'Structured output, tool calling and '],
  [10, 'Document set, two chunking strategie'],
  [10, 'Hybrid search, a reranker, and 30 to'],
  [11, 'Eval set of 50 cases scored with rec'],
  [11, 'Judge calibrated on 30 human-labeled'],
  [12, 'Traces on every call, with spend lim'],
  [13, 'Injection test set inside the evals'],
  [14, 'Java basics: 20 small exercises on c'],
  [15, 'Live assistant, eval report in the R'],
  [16, 'Agent on raw API calls with loop cap'],
  [17, 'MCP server with approval on writes'],
  [18, 'Three n8n workflows'],
  [19, 'Webhook processing on a queue with r'],
  [20, 'Eight system designs drawn'],
  [21, 'Phase 2 app on one cloud with a budg'],
  [22, 'One design note per project, and the'],
  [23, 'Order-to-cash and procure-to-pay exp'],
  [24, 'CAP service with a domain model, han'],
  [25, 'List report and object page on your '],
  [26, 'One freestyle UI5 screen in TypeScri'],
  [27, 'Ten small ABAP exercises solved with'],
  [28, 'CDS view entities with associations '],
  [29, 'Managed RAP business object with dra'],
  [29, 'Validations, determinations, an acti'],
  [30, 'ATC checks clean, extension type of '],
  [31, 'CAP app on BTP with role collections'],
  [32, 'Requests classified through the gene'],
  [33, 'One released S/4HANA API called thro'],
  [34, 'Two timed practice tasks, then C_ABA'],
  [14, 'JPA entities with a one-to-many rela'],
  [14, 'One Testcontainers test against a re'],
  [14, 'Spring Boot gateway: JWT auth, rate '],
  [35, 'Foundations, Scaling and Data & Stor'],
  [35, 'Your phase 1 API sized on paper: req'],
  [35, 'Two Design Lab challenges passed'],
  [20, 'The rest of your System Design cours'],
];
/** How each gate check starts, phase by phase. */
const CHECKS_BEFORE: readonly (readonly string[])[] = [
  [
    'Without AI, in 90 minutes, add an en',
    'CI is green on every push and the se',
    'Explain every file in a 15-minute re',
  ],
  [
    'Eval report on at least 50 questions',
    'A prompt-injection test set runs, an',
    'App live, README explains the archit',
    'Without AI, in 90 minutes, add a sec',
  ],
  [
    'Three projects public, each with a R',
    'At least 40 applications sent and ev',
    'Sketch a system design aloud in 30 m',
  ],
  [
    'SAP project public with a README, a ',
    'Without AI, in 90 minutes, add a fie',
    'C_ABAPD passed, or the retake booked',
    'At least 15 SAP-specific application',
  ],
];
const MATERIALS_BEFORE =
  'py-tut fluent uv pydantic fastapi-bc fastapi-tpl fcc-api fastapi-tut pg-course luke pg-docs cs50sql docker-2026 docker-nana docker-docs eng-review pytest-docs playwright pytest-book portswigger fastapi-sec owasp10 owasp-cs fcc-gha gha-docs claude-docs aie aie-gh rag-scratch dlai-rag pgvector prod-rag hamel-evals langfuse owasp-llm dev-java fcc-spring3 fcc-jpa spring4-mig spring-guides spring-jwt tc-spring effective-java ng-signals anth-agents hf-agents anth-mcp mcp-docs fcc-mcp n8n bullmq sd-course ddia sd-primer fcc-aws design-docs erp cap-b2b cap-fs cap-learn fe-cap ui5-walk ui5-sap ui5-ts abap-lj rap100 rap100-gh rapbook cleancore sap-learn genai-hub api-hub cabapd';

describe("the numbers the learner's records are kept by", () => {
  it('still name the same skills', () => {
    SUBJECTS_BEFORE.forEach((word, i) => {
      expect(SKILLS[i].n).toBe(i + 1);
      expect(SKILLS[i].name, `#${i + 1}`).toContain(word);
    });
  });

  it('still point at the same milestones and gate checks', () => {
    MILESTONES_BEFORE.forEach(([n, text], i) => {
      expect(MILESTONES[i].skill, `milestone ${i}`).toBe(n);
      expect(MILESTONES[i].text.startsWith(text), `milestone ${i}`).toBe(true);
    });
    CHECKS_BEFORE.forEach((checks, i) => {
      checks.forEach((text, j) => {
        const now = PHASES[i].checks[j].text;
        expect(now.startsWith(text), `check ${i + 1}-${j}`).toBe(true);
      });
    });
  });

  it('keep every material, by its id', () => {
    for (const id of MATERIALS_BEFORE.split(' ')) {
      expect(MATERIAL_BY_ID.has(id), id).toBe(true);
    }
  });
});

describe('the plan', () => {
  const live = SKILLS.filter((s) => s.track === 'plan');

  it('numbers its skills in order, each with a place in the study order', () => {
    expect(SKILLS.map((s) => s.n)).toEqual(SKILLS.map((_, i) => i + 1));
    expect(STUDY_ORDER).toHaveLength(SKILLS.length);
    expect(new Set(STUDY_ORDER.map((s) => s.n)).size).toBe(SKILLS.length);
    // Phase after phase, then the parked skills, then the weekly ones.
    const tracks = STUDY_ORDER.map((s) => s.track);
    expect(tracks).toEqual([
      ...live.map(() => 'plan'),
      ...SKILLS.filter((s) => s.track === 'parked').map(() => 'parked'),
      ...SKILLS.filter((s) => s.track === 'weekly').map(() => 'weekly'),
    ]);
    const phases = STUDY_ORDER.slice(0, live.length).map((s) => s.phase);
    expect(phases).toEqual([...phases].sort());
  });

  it('puts the job first: Angular by hand, then Java, then SQL', () => {
    expect(STUDY_ORDER.slice(0, 3).map((s) => s.n)).toEqual([36, 14, 3]);
    const order = STUDY_ORDER.map((s) => s.n);
    expect(order.indexOf(1)).toBeGreaterThan(order.indexOf(38));
    expect(skill(14).phase).toBe(1);
    expect(skill(23).track).toBe('parked');
    expect(() => skill(99)).toThrow(RangeError);
  });

  it('fits its weeks: every gate comes after the hours it needs', () => {
    let hours = 0;
    let day = parseDay('2026-12-28');
    for (const phase of PHASES) {
      const gate = parseDay(phase.gate);
      expect(weekday(gate)).toBe(6);
      // The last week before the end is for catching up.
      const last = phase.n === 4 ? gate - 7 : gate;
      for (; day <= last; day++) hours += baseHours(day);
      const due = live
        .filter((s) => s.phase <= phase.n)
        .reduce((sum, s) => sum + s.hours, 0);
      expect(hours, phase.name).toBeGreaterThan(due);
    }
    expect(live.reduce((sum, s) => sum + s.hours, 0)).toBe(410);
  });

  it('gives every skill in it a milestone, and dates inside the phase', () => {
    for (const s of SKILLS.filter((k) => k.track !== 'parked')) {
      const own = MILESTONES.filter((m) => m.skill === s.n && !m.retired);
      // The weekly French has checks only; the others have something to make.
      if (s.n !== 40) expect(own.length, s.name).toBeGreaterThan(0);
      for (const m of own) {
        if (m.by) expect(m.by <= PHASES[s.phase - 1].gate, m.text).toBe(true);
      }
    }
    for (const phase of PHASES) {
      const asked = phase.checks.filter((c) => !c.retired);
      expect(asked.length, phase.name).toBeGreaterThan(1);
      for (const check of asked) {
        if (check.by) expect(check.by <= phase.gate, check.text).toBe(true);
      }
    }
  });

  it('says what to keep and what to drop among its own skills only', () => {
    for (const n of [...NEVER_DROP, ...DROP_FIRST]) {
      expect(skill(n).track, `#${n}`).toBe('plan');
    }
    expect(NEVER_DROP.filter((n) => DROP_FIRST.includes(n))).toEqual([]);
  });
});
