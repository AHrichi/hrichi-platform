// What each skill is for (ADR-0059): what to learn, what the learner can do
// at the end, the skills it builds on, and the job title it brings in reach.
// The numbers about job ads are from docs/studytrack/market-review.md.

/** A skill another one builds on, and what it takes from it. */
export interface Need {
  readonly skill: number;
  readonly why: string;
}

/** A job title in reach once a skill is finished. */
export interface JobTitle {
  readonly title: string;
  /** What this skill adds to it. */
  readonly plus: string;
  /** What to type into a job board, as the ads write it. */
  readonly search: string;
  /** Skills the title promises: with one of them parked, it's out of reach. */
  readonly names?: readonly number[];
}

export interface SkillGuide {
  /** What it's for; for a parked skill, why it waits. */
  readonly why: string;
  /** What to learn, in order. */
  readonly learn: readonly string[];
  /**
   * What the learner can do once it's finished, to tick one by one. Append
   * only: a tick is kept by `skill-index`.
   */
  readonly can: readonly string[];
  readonly needs: readonly Need[];
  /** Where to practise or compare, in the learner's own platform repo. */
  readonly practice?: string;
  /** Left out for a skill that brings no title of its own. */
  readonly job?: JobTitle;
}

/** The title before the first skill of the plan, and how the ads write it. */
export const FIRST_TITLE = 'Angular Developer';
export const FIRST_SEARCH = 'Développeur Angular';

/** Names short enough for a stop on the map; the others keep their own. */
export const SHORT_NAMES: Readonly<Record<number, string>> = {
  36: 'Angular by hand',
  14: 'Java + Spring Boot',
  3: 'SQL',
  4: 'Docker',
  37: 'Tests + CI/CD',
  38: 'Shop app',
  1: 'Python',
  16: 'AI agents',
  21: 'Azure',
  35: 'System design',
  39: 'React',
  7: 'Security',
  19: 'Queues',
  20: 'Design in depth',
  17: 'MCP',
  40: 'French and English',
  41: 'Interview practice',
  42: 'Applications',
};

export const SKILL_GUIDES: Readonly<Record<number, SkillGuide>> = {
  // Phase 1: hireable core
  36: {
    why: 'A live coding test comes before most offers, and about one company in three bans AI in it. This is Angular from an empty file, with only the docs open.',
    learn: [
      'Components, inputs, outputs and templates, typed from an empty file',
      'Signals, computed and linked signals',
      'Forms with validation and error messages',
      'HTTP requests with their loading, error and empty states; interceptors',
      'RxJS: map, switchMap, debounceTime and catchError, and when a signal is enough',
      'Routes that load on demand, and guards',
      'TypeScript: narrowing, generics and utility types',
      'Component tests, written before the component',
    ],
    can: [
      'Build a typed list with a search box from an empty file in 45 minutes',
      'Build a form with validation and clear error messages, with only the docs open',
      'Load data and show its loading, error and empty states',
      'Explain signals and observables, and say when you pick each',
      'Write a test first, then the component that passes it',
    ],
    needs: [],
    practice:
      'An empty Angular project with AI switched off. Then rebuild one small component of your design system (libs/design-system/ui) and compare.',
    job: {
      title: FIRST_TITLE,
      plus: 'ready for live coding',
      search: FIRST_SEARCH,
    },
  },
  14: {
    why: 'Java is the backend asked for beside Angular: five of the nine Angular ads read in Tunisia want both. It is the shortest way from frontend to full stack, so it gets the most hours.',
    learn: [
      'Java for a TypeScript developer: classes, records, interfaces, generics, collections, streams and exceptions',
      'Spring Boot: beans, dependency injection, configuration, and a build with Gradle or Maven',
      'A REST API: controllers, DTOs, validation and clear error answers',
      'Data with JPA: entities, relations, transactions and the N+1 problem',
      'Migrations with Flyway',
      'Tests with JUnit, Mockito, MockMvc and Testcontainers',
      'Login with Spring Security: hashed passwords, JWT and roles',
    ],
    can: [
      'Add an endpoint with validation, an error answer and its test in 45 minutes, without AI',
      'Explain how Spring creates your objects and hands them to each other',
      'Map a one-to-many relation, find an N+1 problem in the log and fix it',
      'Protect an endpoint by role, and prove with a test that the wrong user is refused',
      'Read a stack trace you have never seen and find the line to change',
    ],
    needs: [
      {
        skill: 36,
        why: 'Types, classes, generics and tests carry over from TypeScript',
      },
    ],
    practice:
      'apps/orbit-api in your platform repo is Spring Boot 4 with validation, error answers and tests. Follow one request from the controller to its test, then build your own API with what it lacks: a database and a login.',
    job: {
      title: 'Angular / Spring Boot Developer',
      plus: 'an API of your own',
      search: 'Ingénieur Angular Spring Boot',
    },
  },
  3: {
    why: 'SQL is named in 21 of the 38 developer ads read in Tunisia, more than any programming language. Your API is only as good as the queries behind it.',
    learn: [
      'Tables, keys, constraints and normalisation',
      'Joins, grouping, subqueries and common table expressions',
      'Window functions',
      'Transactions and isolation levels',
      'Indexes, and reading a query plan with EXPLAIN',
      'Changing a live schema with migrations',
    ],
    can: [
      'Write a query with two joins and a group-by on paper, then run it',
      'Design the tables of a small shop and explain every key',
      'Read an EXPLAIN plan, add the right index and show the difference',
      'Say what a transaction protects, with an order as the example',
    ],
    needs: [{ skill: 14, why: 'The queries run behind your API' }],
    practice:
      'The migrations of the Gabes app (apps/products/gabes/supabase/migrations) show a real schema growing one change at a time.',
    job: {
      title: 'Full-Stack Java Developer',
      plus: 'solid SQL',
      search: 'Développeur Java Full Stack',
      names: [14],
    },
  },

  // Phase 2: proof
  4: {
    why: "One command starts your app anywhere: on a colleague's computer, in the pipeline and on the server. Containers are named in 39 of the 85 ads read.",
    learn: [
      'Images, layers, containers, volumes and networks',
      'A multi-stage Dockerfile for a Java app',
      'Compose: the app, its database and their health checks',
      'Configuration and secrets from the environment',
      'Logs, and looking inside a running container',
      'What Kubernetes adds, in words only',
    ],
    can: [
      'Start your API and its database with one command on a clean computer',
      'Write a multi-stage Dockerfile and explain every line',
      'Find out from its logs why a container stops',
      'Say what Kubernetes would add, and why the shop does not need it yet',
    ],
    needs: [
      { skill: 14, why: 'Your API goes into the image' },
      { skill: 3, why: 'Postgres runs beside it' },
    ],
    practice:
      'apps/orbit-api/Dockerfile in your platform repo is a multi-stage build. Write yours first, then compare.',
    job: {
      title: 'Full-Stack Java Developer',
      plus: 'Docker',
      search: 'Développeur Java Full Stack Docker',
      names: [14],
    },
  },
  37: {
    why: 'Tests are named in two of three ads read, and a CI/CD pipeline in half of them. They are also what lets you change code without fear.',
    learn: [
      'What to test where: a unit, a slice of the app, the whole path',
      'Component tests in Angular, slice tests in Spring Boot',
      'One path through the whole app with Playwright',
      'A pipeline that installs, lints, tests and builds, with caching',
      'Secrets, and a main branch nobody can break',
      'Git in a team: small branches, pull requests, rebase, undoing a mistake',
      "Reviewing someone else's change",
    ],
    can: [
      'Say which test you would write for a bug, and why at that level',
      'Set up a pipeline from an empty file that stops when a test fails',
      'Fix a flaky test by finding its cause',
      'Open a pull request that a reviewer can read in ten minutes',
      'Undo a bad commit, pushed or not, without losing work',
    ],
    needs: [
      { skill: 36, why: 'Your Angular tests run in it' },
      { skill: 14, why: 'So do your Java tests' },
      { skill: 4, why: 'It builds the image' },
    ],
    practice:
      '.github/workflows/ci.yml and the Playwright suites in your platform repo. Explain each job aloud before you write your own.',
    job: {
      title: 'Full-Stack Java Developer',
      plus: 'tests and CI/CD',
      search: 'Développeur Full Stack Java Angular CI/CD',
      names: [14],
    },
  },
  38: {
    why: 'One finished product says more than ten courses. It is the story you tell in every interview, and everything after it is built into it.',
    learn: [
      'Cutting a product into small steps that each work',
      'An Angular client typed from the API',
      'Products, a cart and orders, with stock that never goes below zero',
      'Test payments, and what happens when one fails',
      'Roles in the screens as well as in the API',
      'Errors, logs and a health check on the live app',
      'A README with a drawing, and a short video',
    ],
    can: [
      'Show the live app and follow one order from the click to its row in the database',
      'Explain three decisions you made, and what you gave up for each',
      'Show what happens when a payment fails, or when two people buy the last item',
      'Change one feature while someone watches',
    ],
    needs: [
      { skill: 36, why: 'Its screens' },
      { skill: 3, why: 'Its data, behind your API' },
      { skill: 37, why: 'Its tests and its pipeline' },
    ],
    practice:
      'If you already have a shop app, finish that one. The apps under apps/products in your platform repo show what finished looks like: live, tested, with their decisions written down.',
    job: {
      title: 'Full-Stack Java Developer',
      plus: 'a live product to show',
      search: 'Développeur Full Stack Spring Boot Angular',
      names: [14],
    },
  },

  // Phase 3: AI edge
  1: {
    why: 'Most AI work is written in Python, and 16 of the 38 ads read in Tunisia name it. You need enough to write a small service well, not to become a Python developer.',
    learn: [
      'Python for someone who programs: comprehensions, data classes, modules, uv',
      'Type hints, and a type checker that passes',
      'A small FastAPI service with Pydantic models',
      'pytest: fixtures and parametrised tests',
      'What surprises a TypeScript developer: mutable defaults, copies, scope',
    ],
    can: [
      'Write a typed function and its tests without looking anything up',
      'Build a service with two endpoints, validation and tests in 90 minutes',
      'Explain one Python surprise, such as a mutable default argument',
      "Read someone else's file and say what it does and what could break",
    ],
    needs: [{ skill: 14, why: 'The same API ideas, in a second language' }],
    practice: 'Put one small Python service beside the shop, with one job.',
    job: {
      title: 'Full-Stack Developer',
      plus: 'Java and Python',
      search: 'Développeur Full Stack Java Python',
      names: [14],
    },
  },
  16: {
    why: 'AI comes up in half of the ads read. Showing it at work inside a product, with limits, says more than a chat demo; yours works in your own shop.',
    learn: [
      'Calling a model: messages, streaming, structured output, tokens and cost',
      'Tools: describing them, and checking what the model asks for',
      'The agent loop, with a cap on its steps and its spending',
      'Your approval before anything is written',
      'Prompt injection, and tests for it',
      'Traces: seeing each step afterwards',
    ],
    can: [
      'Draw the loop of an agent and say where it stops',
      'Add a tool to the agent, with its input checked and a test',
      'Show an injection attempt and what your app does with it',
      'Say when a plain function is better than an agent',
    ],
    needs: [
      { skill: 1, why: 'The agent is written in Python' },
      { skill: 38, why: 'It works inside the live shop' },
    ],
    practice:
      'apps/assistant-edge in your platform repo turns a sentence into a checked tool call, and its live tests can run against a model on your own computer.',
    job: {
      title: 'Full-Stack AI Developer',
      plus: 'an agent in a live app',
      search: 'Ingénieur IA, Développeur IA',
    },
  },
  21: {
    why: 'Cloud comes up in 41 of the 85 ads read. In the Angular and Java ads from Tunisia the cloud named is Azure, so it is Azure first.',
    learn: [
      'Regions, resource groups, identity and shared responsibility',
      'A budget alert, before anything else',
      'Running your image on Container Apps',
      'A managed Postgres, and secrets in the right place',
      'Logs, and scaling down to nothing',
      'Deploying from the pipeline',
    ],
    can: [
      "Deploy the shop's image to Azure from the command line, then delete it all",
      'Show the budget alert you set, and say what it does not do',
      'Say who is responsible for what: you or the cloud',
      'Say what the shop would cost a month, and how you worked it out',
    ],
    needs: [
      { skill: 4, why: 'Azure runs your image' },
      { skill: 38, why: 'The app you deploy' },
    ],
    practice:
      'docs/architecture.md in your platform repo explains the free hosting you already use. Compare it with Azure, cost by cost.',
    job: {
      title: 'Full-Stack AI Developer',
      plus: 'Azure',
      search: 'Développeur Full Stack Azure',
      names: [16],
    },
  },
  35: {
    why: 'With experience, interviews move from writing a feature to explaining how you would build something bigger, aloud and at a whiteboard.',
    learn: [
      'What load balancers, caches, queues and databases are each for',
      'Rough numbers: users, requests a second, storage',
      'Reads against writes, and where a cache helps',
      'What fails first, and what the user sees then',
      'Microservices, and when one application is better',
      'Drawing a system so that others understand it',
    ],
    can: [
      'Size a system on paper: requests a second, storage and bandwidth',
      'Draw your shop and point at what breaks first under load',
      'Explain a cache, and two ways it can be wrong',
      'Say why you would not start with microservices',
    ],
    needs: [{ skill: 38, why: 'A system you know from the inside' }],
    practice:
      'Your own System Design course, then one drawing of the shop for its README.',
    job: {
      title: 'AI Software Engineer',
      plus: 'system design interviews',
      search: 'AI Software Engineer, Ingénieur logiciel IA',
      names: [16],
    },
  },

  // Phase 4: stronger in the job
  39: {
    why: 'React comes up in 31 of the 85 ads read, Angular in 30. With both you can answer either, and you already know the ideas.',
    learn: [
      'Components, JSX, props and state',
      'Effects, and the many times you do not need one',
      'Forms and requests',
      'Hooks of your own',
      'React with TypeScript',
      'Tests with Testing Library',
      'What Angular does for you and React leaves to you',
    ],
    can: [
      "Build the shop's product list in React from an empty file",
      'Say when an effect is the wrong tool, and what to use instead',
      'Turn an Angular component with signals into React, and say what changed',
      'Write the same test for both versions',
    ],
    needs: [
      { skill: 36, why: 'The same ideas: components, state and inputs' },
      { skill: 38, why: 'A real screen to rebuild' },
    ],
    practice: 'Rebuild one shop screen. The API stays as it is.',
    job: {
      title: 'Full-Stack Engineer',
      plus: 'Angular or React',
      search: 'Développeur Full Stack React',
    },
  },
  7: {
    why: 'Every company has a login, and mistakes there are the expensive kind. You learn it by attacking your own app first.',
    learn: [
      'Sessions, cookies and JWT, and when to use which',
      'OAuth2 and OpenID Connect: what happens at "Sign in with…"',
      'Access control on every object, not only on every page',
      'SQL injection, XSS, CSRF and SSRF, by doing them in a lab',
      'Security headers and a content security policy',
      'Passwords, secrets and updating what you depend on',
      'Scanners: what they find and what they miss',
    ],
    can: [
      'Explain every step of "Sign in with GitHub" at a whiteboard',
      "Read another user's order by changing an id, then close the hole and test it",
      'Solve an SQL injection lab and an XSS lab without hints',
      'Explain each security header your app sends',
    ],
    needs: [
      { skill: 14, why: 'It goes on from your Spring Security login' },
      { skill: 38, why: 'The app you attack, then fix' },
    ],
    practice:
      'tools/scripts/prepare-hosting.mjs in your platform repo writes the headers of every app. Explain each one.',
    job: {
      title: 'Full-Stack Engineer',
      plus: 'security',
      search: 'Ingénieur Full Stack, sécurité applicative',
    },
  },
  19: {
    why: 'Emails, stock and invoices should not keep a customer waiting. Kafka or RabbitMQ is named in 11 of the 44 Angular and Java ads read.',
    learn: [
      'Why work goes to a queue, and what gets harder when it does',
      'Producers, consumers and acknowledgements',
      'Retries that wait longer each time, and where a failing message ends up',
      'Handling the same message twice without harm',
      'RabbitMQ with Spring',
      "Kafka's words: topic, partition, offset, consumer group",
      'Redis as a cache',
    ],
    can: [
      'Move the order email to a queue and show that it survives a restart',
      'Make a consumer safe when the same message comes twice',
      'Explain RabbitMQ and Kafka, and which one you would pick for the shop',
      'Show what happens to a message that keeps failing',
    ],
    needs: [{ skill: 38, why: 'The slow work in your shop' }],
    practice:
      'The notices of the Gabes app in your platform repo wait in a Postgres table, are claimed one batch at a time and tried three times: a queue without a queue server. Compare it with RabbitMQ.',
    job: {
      title: 'Full-Stack Engineer',
      plus: 'queues and events',
      search: 'Développeur Full Stack Spring Boot Kafka',
    },
  },
  20: {
    why: 'This is the step from writing features to deciding how they are built: what senior and lead interviews are about.',
    learn: [
      'Reliability: timeouts, retries and circuit breakers',
      'Copies of data, and how far apart they may drift',
      'Splitting data when one database is not enough',
      'Logs, metrics and traces',
      'Security and cost as limits on a design',
      'Writing a design note that others can disagree with',
    ],
    can: [
      'Explain a real design in ten minutes, down to what fails first',
      'Compare two designs for the same problem and choose one in writing',
      'Say what you would measure before you change anything',
      'Take a question you did not expect without starting again',
    ],
    needs: [
      { skill: 35, why: 'The words and the drawings' },
      { skill: 19, why: 'Queues, one of the building blocks' },
    ],
    practice:
      "docs/adr in your platform repo holds one decision a file. Write the shop's next one the same way.",
    job: {
      title: 'Senior Full-Stack Engineer',
      plus: 'leads a design',
      search: 'Tech Lead Angular Spring',
    },
  },
  17: {
    why: 'MCP is how AI apps plug into other tools. A small server for the shop lets any assistant work with it: a first step toward products of your own.',
    learn: [
      'Tools, resources and prompts: what a server offers',
      'A server in TypeScript',
      'Limits: read-only first, inputs checked, who is asking',
      'Trying it out before an assistant uses it',
    ],
    can: [
      'Write a small server with one tool and one resource',
      'Connect it to an assistant and show it answering about the shop',
      'Say what the server must never do, and how you prevent it',
    ],
    needs: [{ skill: 16, why: 'Tools, in a shape other apps can use' }],
    practice: 'Give it the part of the shop that only reads, first.',
    job: {
      title: 'AI Product Engineer',
      plus: 'tools other apps can use',
      search: 'Full-Stack AI Engineer',
      names: [16],
    },
  },

  // Every week
  40: {
    why: '27 of the 38 developer ads read in Tunisia ask for French, and work from abroad asks for English. Four short sessions a week, aloud, from the first week.',
    learn: [
      'Presenting yourself in two minutes',
      'A project in order: the problem, what you did, what came of it',
      'The technical words in French: requête, base de données, mise en production',
      'Asking someone to repeat, or to put it another way',
      'Questions on salary, notice and remote work',
      'The same, in English',
    ],
    can: [
      'Present yourself in French for two minutes without notes',
      'Explain your shop app in French to someone who does not code',
      'Take three follow-up questions in French without changing language',
      'Do the same interview in English',
    ],
    needs: [],
  },
  41: {
    why: 'Interviewing is a skill of its own. Two sessions a week, at least one of them aloud and without AI, from the first week.',
    learn: [
      'Live coding: think aloud, and test small steps',
      'Questions on Angular, TypeScript, Java and SQL, answered from memory',
      'Stories about your work: the situation, what you did, what came of it',
      'Working with AI while someone watches: explain every line it writes',
      'What to ask the company',
      'After an interview: note what you could not answer, and learn that next',
    ],
    can: [
      'Solve a small task in 45 minutes while you explain what you do',
      'Tell five stories about your projects, two minutes each',
      'Answer twenty Angular questions and twenty Java ones without notes',
      'Say "I don\'t know", then how you would find out',
    ],
    needs: [{ skill: 40, why: 'You answer in French or in English' }],
  },
  42: {
    why: 'An application that goes through a person gets an interview far more often than a cold one, so at least two a week start with a message to someone at the company.',
    learn: [
      'Reading an ad: what they need, and the words they use for it',
      'A one-page CV, results first, in French and in English',
      'A short message to a developer or a recruiter at the company',
      'Where to look: Tanitjobs, LinkedIn, Welcome to the Jungle and company pages',
      'Writing down every application and every reply',
      'Following up after a week',
      'Reading an offer: pay, trial period and notice',
    ],
    can: [
      'Fit your CV to an ad in fifteen minutes',
      'Write to someone at a company in five lines',
      'Say what salary you ask for, and why',
      'Show every application with its reply, or the lack of one',
    ],
    needs: [{ skill: 41, why: 'You are ready when they call' }],
  },

  // Parked
  2: {
    why: 'A complete API in Python. Parked: your Java API teaches the same ideas, and #1 already ends with a small FastAPI service.',
    learn: [
      'Dependencies, errors and background tasks in FastAPI',
      'SQLAlchemy or SQLModel, with Alembic migrations',
      'Paging, filtering and versions of an API',
    ],
    can: [
      'Build an API with a database, migrations and tests in FastAPI',
      'Explain what changes between it and your Spring Boot one',
    ],
    needs: [{ skill: 1, why: 'The language and the first service' }],
  },
  5: {
    why: "Reading AI's code as strictly as a colleague's. Parked as a subject of its own: you practise it every time you explain the lines AI wrote.",
    learn: [
      'What to look for: wrong behaviour, missing cases, invented APIs, holes',
      'Asking for smaller changes, and for the tests first',
    ],
    can: [
      'Find the bugs in a change AI wrote, and prove each with a test',
      'Say no to a change that works but should not be merged',
    ],
    needs: [{ skill: 37, why: 'Tests and reviews' }],
  },
  6: {
    why: 'Testing a Python app in depth. Parked: #37 covers tests for Angular and Java, and #1 the first steps with pytest.',
    learn: [
      'Fixtures, fakes and tests on a real database',
      'Browser tests for a Python app',
    ],
    can: ['Test a Python service at three levels, and say why each is there'],
    needs: [
      { skill: 1, why: 'pytest starts there' },
      { skill: 37, why: 'What to test at each level' },
    ],
  },
  8: {
    why: 'Running your own server. Parked: #37 builds the pipeline, and the shop runs on a free host.',
    learn: [
      'A small Linux server: users, SSH, firewall and updates',
      'A reverse proxy with HTTPS',
      'Deploying without downtime, and going back',
    ],
    can: [
      'Put an app on a bare server behind HTTPS, and bring it back after a restart',
    ],
    needs: [
      { skill: 4, why: 'The image that runs there' },
      { skill: 37, why: 'The pipeline that sends it' },
    ],
  },
  9: {
    why: 'Model APIs in depth. Parked: #16 starts with the parts an agent needs.',
    learn: [
      'Prompts, streaming and structured output with several providers',
      'Limits, retries and falling back to another model',
    ],
    can: ['Swap one model for another without changing the app around it'],
    needs: [{ skill: 1, why: 'The calls are written in Python' }],
  },
  10: {
    why: 'Answers from your own documents, with their sources. Ten of the 85 ads read name it; parked until a job or a product asks for it.',
    learn: [
      'Cutting documents into pieces, embeddings and vector search',
      'Search by words and by meaning together, then reranking',
      'Answers that cite their source, or say they do not know',
    ],
    can: [
      'Answer questions on fifty documents and show the source of each answer',
      'Say why a wrong answer was wrong: the search or the model',
    ],
    needs: [
      { skill: 9, why: 'The model behind it' },
      { skill: 3, why: 'The search runs in Postgres' },
    ],
  },
  11: {
    why: 'Knowing whether an AI feature got better or worse. Parked, and the first to bring back if the job is about AI.',
    learn: [
      'A test set taken from real failures',
      'Checks by code, by people and by another model',
      'Comparing two versions fairly',
    ],
    can: ['Change a prompt and prove with numbers whether it helped'],
    needs: [{ skill: 16, why: 'An AI feature to measure' }],
  },
  12: {
    why: 'What an AI feature costs, and where its time goes. Parked: #16 already keeps a trace of each step.',
    learn: ['Traces, token costs and slow steps', 'Caching what repeats'],
    can: ['Say what one answer costs, and make it cheaper without harm'],
    needs: [{ skill: 16, why: 'Something running to look at' }],
  },
  13: {
    why: 'Attacks on AI apps in depth. Parked: #16 already tests prompt injection on your agent.',
    learn: [
      'The OWASP list for LLM apps, one test for each risk',
      'Keeping secrets and personal data out of prompts and logs',
    ],
    can: ['Run a set of attacks on every change and report what gets through'],
    needs: [{ skill: 16, why: 'The agent under attack' }],
  },
  15: {
    why: 'A chat screen that writes as the model does. Parked: a small one comes with the agent in the shop.',
    learn: ['Streaming into signals', 'Stopping, retrying and showing sources'],
    can: ['Build a chat that streams, stops and recovers from an error'],
    needs: [
      { skill: 36, why: 'The screen' },
      { skill: 16, why: 'What answers' },
    ],
  },
  18: {
    why: 'Joining tools without much code. Parked: three of the 85 ads read name it.',
    learn: ['Triggers, steps, errors and retries in n8n'],
    can: ['Automate one boring task, and notice when it fails'],
    needs: [{ skill: 16, why: 'What an AI step may and may not do' }],
  },
  22: {
    why: 'Working with clients of your own. Parked until there is one.',
    learn: [
      'Turning a wish into a scope, a price and a date',
      'Weekly updates, and saying no politely',
    ],
    can: [
      'Write a one-page proposal with what is in, what is out and the price',
    ],
    needs: [{ skill: 42, why: 'Writing to people you do not know' }],
  },
  23: {
    why: 'The business words behind SAP. Parked with the rest of SAP: none of the 85 ads read requires it.',
    learn: ['Buying, making and selling: the main processes in S/4HANA'],
    can: ['Follow one order through the system and name each document'],
    needs: [],
  },
  24: {
    why: "SAP's framework for services in Node.js. Parked with the rest of SAP.",
    learn: ['Models, services and handlers in CAP', 'Running it on BTP'],
    can: ['Build a CAP service with its own logic and tests'],
    needs: [
      { skill: 36, why: 'TypeScript' },
      { skill: 23, why: 'What the data means' },
    ],
  },
  25: {
    why: 'SAP screens described instead of coded. Parked with the rest of SAP.',
    learn: ['Lists and object pages from annotations, on OData V4'],
    can: ['Build a list and its object page without writing a screen'],
    needs: [{ skill: 24, why: 'The service it shows' }],
  },
  26: {
    why: 'SAP screens written by hand. Parked with the rest of SAP.',
    learn: ['Views, controllers, models and binding in UI5'],
    can: ['Build one freestyle UI5 view, typed and tested'],
    needs: [{ skill: 36, why: 'TypeScript and component thinking' }],
  },
  27: {
    why: "SAP's own language. Parked with the rest of SAP.",
    learn: ['Internal tables, classes and unit tests under ABAP Cloud rules'],
    can: ['Solve small ABAP exercises with a passing cloud check'],
    needs: [{ skill: 23, why: 'What the programs are about' }],
  },
  28: {
    why: 'Tables and views in SAP. Parked with the rest of SAP.',
    learn: ['Dictionary objects, CDS views, associations and access control'],
    can: ['Model one subject in three CDS layers'],
    needs: [
      { skill: 27, why: 'The language' },
      { skill: 3, why: 'The same ideas as SQL' },
    ],
  },
  29: {
    why: 'How modern ABAP apps are built. Parked with the rest of SAP.',
    learn: ['Behaviour, drafts, validations and actions in RAP'],
    can: ['Build a managed business object with a draft and a validation'],
    needs: [{ skill: 28, why: 'The views it stands on' }],
  },
  30: {
    why: 'Extending SAP without breaking its updates. Parked with the rest of SAP.',
    learn: ['Kinds of extension, and released APIs'],
    can: ['Say for each part of an app which kind of extension it is'],
    needs: [{ skill: 29, why: 'An app to sort' }],
  },
  31: {
    why: "SAP's cloud platform. Parked with the rest of SAP.",
    learn: ['Accounts, roles and services on BTP'],
    can: ['Put an app on BTP with roles that are checked'],
    needs: [{ skill: 24, why: 'The app to put there' }],
  },
  32: {
    why: "Models inside SAP's platform. Parked with the rest of SAP.",
    learn: ['Models and prompts through the generative AI hub'],
    can: ['Give one CAP service an AI feature through the hub'],
    needs: [
      { skill: 31, why: 'The platform' },
      { skill: 16, why: 'What an AI feature needs' },
    ],
  },
  33: {
    why: 'Joining SAP to other systems. Parked with the rest of SAP.',
    learn: ['Finding a released API and calling it safely'],
    can: ['Read and write one object through a released API'],
    needs: [{ skill: 24, why: 'The service that calls it' }],
  },
  34: {
    why: 'Preparing for a paid SAP exam. Parked: certificates are hardly named in the ads read.',
    learn: ["The exam's subjects by weight, with timed practice"],
    can: ['Pass a timed practice test well above the limit'],
    needs: [
      { skill: 29, why: 'The largest subject' },
      { skill: 30, why: 'The rules it asks about' },
    ],
  },
};
