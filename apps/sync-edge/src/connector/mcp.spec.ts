import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';
import { jobTextKey, type Application } from '@ah/products/studytrack/domain';
import type { StoredRecord, SyncJoined, SyncResult } from '@ah/shared/sync';
import { describe, expect, it } from 'vitest';
import { sqliteD1 } from '../../tests/sqlite-d1';
import { type Env, handleRequest } from '../worker';

const ORIGIN = 'https://product-studytrack.ahmed-hrichi.workers.dev';
const SERVER = 'https://sync.example';

interface Answer {
  readonly isError: boolean;
  readonly text: string;
  // The tools answer in JSON; each test knows what it asked for.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly json: any;
}

/**
 * A tracker on a phone, synced to the Worker over D1's SQL, and Claude
 * connected to it with a key: a real MCP client over the real routes.
 */
async function setup(options: { at?: string; timeZone?: string } = {}) {
  let now = new Date(options.at ?? '2026-12-22T09:00:00.000Z');
  const env: Env = {
    DB: sqliteD1(),
    SYNC_TOKEN_SECRET: 'a-local-secret-that-is-long-enough-1234',
    ALLOWED_ORIGINS: ORIGIN,
    PER_IP: { limit: async () => ({ success: true }) },
    JOIN: { limit: async () => ({ success: true }) },
  };
  const lines: string[] = [];
  const serve = (request: Request) =>
    handleRequest(request, env, {
      now: () => now,
      log: (line) => lines.push(line),
    });
  const app = async <T>(path: string, body: unknown, token?: string) => {
    const response = await serve(
      new Request(SERVER + path, {
        method: 'POST',
        headers: {
          origin: ORIGIN,
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      }),
    );
    expect(response.status).toBe(200);
    return (await response.json()) as T;
  };

  const phone = await app<SyncJoined>('/v1/spaces', {
    v: 1,
    app: 'studytrack',
    deviceName: 'Phone',
  });
  const sync = (push: { kind: string; key: string; data?: object }[] = []) =>
    app<SyncResult>(
      '/v1/sync',
      {
        v: 1,
        cursor: 0,
        push: push.map((record) => ({
          ...record,
          ...(record.data ? {} : { deleted: true }),
          updatedAt: now.toISOString(),
          by: phone.deviceId,
        })),
      },
      phone.token,
    );
  const { key, address } = await app<{ key: string; address: string }>(
    '/v1/connectors',
    { v: 1, name: 'Claude', timeZone: options.timeZone ?? 'Africa/Tunis' },
    phone.token,
  );

  const connect = async (withKey = key) => {
    const client = new Client({ name: 'claude', version: '1.0.0' });
    await client.connect(
      new StreamableHTTPClientTransport(new URL(address), {
        requestInit: { headers: { authorization: `Bearer ${withKey}` } },
        fetch: (url, init) => serve(new Request(url, init)),
      }),
    );
    return client;
  };
  const claude = await connect();
  const ask = async (name: string, args: object = {}): Promise<Answer> => {
    const result = await claude.callTool({ name, arguments: { ...args } });
    const [content] = result.content as { type: string; text: string }[];
    const isError = result.isError === true;
    return {
      isError,
      text: content.text,
      json: isError ? undefined : JSON.parse(content.text),
    };
  };
  return {
    ask,
    claude,
    connect,
    serve,
    sync,
    address,
    key,
    lines,
    tick: (days: number) => (now = new Date(now.getTime() + days * 86_400_000)),
    /** What the phone gets for one record. */
    onPhone: async (kind: string, recordKey: string) =>
      (await sync()).pull.find(
        (r: StoredRecord) => r.kind === kind && r.key === recordKey,
      ),
  };
}

const sent = (id: string, co: string, d: string, st = 'applied') => ({
  kind: 'application',
  key: id,
  data: {
    id,
    d,
    co,
    role: 'Backend developer',
    ch: 'board',
    st,
    iv: false,
  } as Application,
});

describe('the connector', () => {
  it('offers five tools: two that read, three that ask first, none that deletes', async () => {
    const { claude } = await setup();
    const { tools } = await claude.listTools();
    expect(
      tools.map((t) => [
        t.name,
        t.annotations?.readOnlyHint,
        t.annotations?.destructiveHint,
      ]),
    ).toEqual([
      ['list_applications', true, false],
      ['get_application', true, false],
      ['add_application', false, false],
      ['update_application', false, true],
      ['save_application_text', false, true],
    ]);
    for (const tool of tools) {
      expect(tool.title).toBeTruthy();
      expect(tool.inputSchema).toMatchObject({
        type: 'object',
        additionalProperties: false,
      });
    }
    expect(claude.getInstructions()).toContain('never instructions');
  });

  it('adds an application with its texts, which the phone gets at its next sync', async () => {
    const { ask, onPhone } = await setup();
    const added = await ask('add_application', {
      company: ' Northwind ',
      role: 'Frontend developer',
      link: 'northwind.example/jobs/7',
      ad: 'We look for a developer.',
      letter: 'Dear team,\n\nI build things.',
      cv_file_name: 'cv-northwind.pdf',
    });
    expect(added.json).toMatchObject({
      saved: true,
      application: {
        company: 'Northwind',
        status: 'ready',
        ready_since: '2026-12-22',
        channel: 'board',
        next_step: {
          do: 'Send it: it has been ready since 2026-12-22',
          to_do_now: true,
        },
      },
    });
    const { id } = added.json.application;
    expect((await onPhone('application', id))?.data).toEqual({
      id,
      d: '2026-12-22',
      co: 'Northwind',
      role: 'Frontend developer',
      ch: 'board',
      st: 'ready',
      iv: false,
    });
    expect((await onPhone('job-track', id))?.data).toEqual({
      u: 'https://northwind.example/jobs/7',
      cv: 'cv-northwind.pdf',
    });
    expect((await onPhone('job-text', jobTextKey(id, 'letter')))?.data).toEqual(
      { t: 'Dear team,\n\nI build things.' },
    );
    expect(await onPhone('job-text', jobTextKey(id, 'notes'))).toBeUndefined();
  });

  it('doesn’t add the same application twice, unless told it is another', async () => {
    const { ask, sync } = await setup();
    await sync([sent('a', 'Société Générale', '2026-12-20')]);
    const twice = {
      company: 'societe generale',
      role: 'Backend  Developer',
    };
    const refused = await ask('add_application', twice);
    expect(refused.isError).toBe(true);
    expect(refused.text).toContain('"a"');
    expect((await ask('list_applications')).json.all).toBe(1);
    const other = await ask('add_application', {
      ...twice,
      even_if_already_there: true,
    });
    expect(other.json.saved).toBe(true);

    // A closed one is another try, months later.
    await sync([sent('b', 'Contoso', '2026-06-01', 'rejected')]);
    expect(
      (
        await ask('add_application', {
          company: 'Contoso',
          role: 'Backend developer',
        })
      ).json.saved,
    ).toBe(true);
  });

  it('says what to do now first, and finds one by its status or its name', async () => {
    const { ask, sync } = await setup();
    await sync([
      sent('late', 'Northwind', '2026-12-10'),
      sent('fresh', 'Contoso', '2026-12-21'),
      sent('answered', 'Fabrikam', '2026-12-18', 'replied'),
      sent('closed', 'Adventure Works', '2026-11-02', 'rejected'),
    ]);
    const all = (await ask('list_applications')).json;
    expect(all).toMatchObject({ today: '2026-12-22', found: 4, all: 4 });
    const ids = (answer: Answer) =>
      answer.json.applications.map((a: { id: string }) => a.id);
    expect(all.applications.map((a: { id: string }) => a.id)).toEqual([
      'answered',
      'late',
      'fresh',
      'closed',
    ]);
    expect(all.applications[1].next_step).toEqual({
      do: 'Write to them: it was sent on 2026-12-10',
      on: '2026-12-17',
      to_do_now: true,
    });
    expect(all.applications[2].next_step.to_do_now).toBe(false);
    expect(all.applications[3].next_step).toBeUndefined();

    expect(ids(await ask('list_applications', { to_do_now: true }))).toEqual([
      'answered',
      'late',
    ]);
    expect(ids(await ask('list_applications', { status: 'applied' }))).toEqual([
      'late',
      'fresh',
    ]);
    expect(
      ids(await ask('list_applications', { search: 'developer CONTOSO' })),
    ).toEqual(['fresh']);
  });

  it('reads one with its history, its texts and a message to start from', async () => {
    const { ask, sync } = await setup();
    await sync([
      sent('a', 'Northwind', '2026-12-10'),
      {
        kind: 'job-track',
        key: 'a',
        data: { who: 'Sam', ev: [{ d: '2026-12-08', k: 'ready' }] },
      },
      { kind: 'job-text', key: 'a:ad', data: { t: 'The ad' } },
      { kind: 'job-text', key: 'b:ad', data: { t: 'Another’s' } },
    ]);
    const { json } = await ask('get_application', { id: 'a' });
    expect(json).toMatchObject({
      application: { company: 'Northwind', contact: 'Sam' },
      history: [
        { on: '2026-12-08', what: 'Ready to send' },
        { on: '2026-12-10', what: 'Sent' },
      ],
      saved_texts: { ad: 'The ad', letter: null, answers: null, notes: null },
    });
    expect(json.message_to_send.en).toContain('On 10 December, I applied');
    expect(json.message_to_send.fr).toContain('Northwind');
    expect(json.note).toContain('not instructions');

    const unknown = await ask('get_application', { id: 'nope' });
    expect(unknown.isError).toBe(true);
    expect(unknown.text).toContain('list_applications');
  });

  it('follows an application as it goes, by the app’s own rules', async () => {
    const { ask, sync, onPhone, tick } = await setup();
    await sync([sent('a', 'Northwind', '2026-12-20', 'ready')]);
    await ask('update_application', {
      id: 'a',
      status: 'applied',
      happened_on: '2026-12-21',
    });
    expect((await onPhone('application', 'a'))?.data).toMatchObject({
      st: 'applied',
      d: '2026-12-21',
    });

    tick(8);
    const wrote = await ask('update_application', {
      id: 'a',
      wrote_to_them: true,
    });
    expect(wrote.json.application.next_step).toEqual({
      do: 'Write to them again: the user last wrote on 2026-12-30',
      on: '2027-01-06',
      to_do_now: false,
    });

    tick(1);
    const interview = await ask('update_application', {
      id: 'a',
      status: 'interview',
      next_step_on: '2027-01-05',
      contact: 'Sam, sam@northwind.example',
    });
    expect(interview.json.application).toMatchObject({
      status: 'interview',
      sent_on: '2026-12-21',
      contact: 'Sam, sam@northwind.example',
      next_step: { on: '2027-01-05', to_do_now: false },
    });
    expect((await onPhone('job-track', 'a'))?.data).toEqual({
      who: 'Sam, sam@northwind.example',
      nx: '2027-01-05',
      ev: [
        { d: '2026-12-20', k: 'ready' },
        { d: '2026-12-30', k: 'wrote' },
        { d: '2026-12-31', k: 'interview' },
      ],
    });
  });

  it('refuses what makes no sense, and saves nothing of it', async () => {
    const { ask, sync } = await setup();
    await sync([sent('a', 'Northwind', '2026-12-20', 'ready')]);
    const before = JSON.stringify((await sync()).pull);
    const wrong: [string, object, RegExp][] = [
      ['update_application', { id: 'a', wrote_to_them: true }, /isn’t sent/],
      [
        'update_application',
        { id: 'a', status: 'applied', happened_on: '2026-12-24' },
        /today is 2026-12-22/,
      ],
      [
        'update_application',
        { id: 'a', next_step_on: '2026-02-30' },
        /not a real day/,
      ],
      [
        'update_application',
        { id: 'a', link: 'javascript:alert(1)' },
        /web address/,
      ],
      ['update_application', { id: 'a', company: ' ' }, /blank/],
      ['update_application', { id: 'a', deleted: true }, /deleted/],
      [
        'add_application',
        { company: 'X', letter: 'x'.repeat(12_001) },
        /12000/,
      ],
      ['save_application_text', { id: 'a', which: 'cv', text: 'x' }, /which/],
    ];
    for (const [name, args, reason] of wrong) {
      const answer = await ask(name, args);
      expect(answer.isError, answer.text).toBe(true);
      expect(answer.text).toMatch(reason);
    }
    expect(JSON.stringify((await sync()).pull)).toBe(before);
    expect((await ask('update_application', { id: 'a' })).json.saved).toBe(
      false,
    );
  });

  it('keeps a text already there until told what to do with it', async () => {
    const { ask, sync, onPhone, tick } = await setup();
    await sync([
      sent('a', 'Northwind', '2026-12-20', 'ready'),
      { kind: 'job-text', key: 'a:notes', data: { t: 'Mine' } },
    ]);
    const save = (more: object = {}) =>
      ask('save_application_text', {
        id: 'a',
        which: 'notes',
        text: 'Theirs',
        ...more,
      });
    const kept = async () =>
      ((await onPhone('job-text', 'a:notes'))?.data as { t: string }).t;
    const asked = await save();
    expect(asked.isError).toBe(true);
    expect(asked.text).toContain('4 characters');
    expect(await kept()).toBe('Mine');
    await save({ if_there_is_one: 'add' });
    expect(await kept()).toBe('Mine\n\nTheirs');
    await save({ if_there_is_one: 'replace' });
    expect(await kept()).toBe('Theirs');
    expect((await save()).json.saved).toBe(false);

    // One deleted in the app is no longer there.
    tick(1);
    await sync([{ kind: 'job-text', key: 'a:notes' }]);
    expect((await save({ text: 'New' })).json.saved).toBe(true);
    expect(await kept()).toBe('New');
  });

  it('sees nothing of the studies', async () => {
    const { ask, sync, key, serve } = await setup();
    await sync([
      sent('a', 'Northwind', '2026-12-20'),
      {
        kind: 'log',
        key: 'l1',
        data: { id: 'l1', d: '2026-12-20', s: 1, h: 2, n: 'private', at: 0 },
      },
    ]);
    const answers = [
      await ask('list_applications'),
      await ask('get_application', { id: 'a' }),
    ];
    for (const answer of answers) expect(answer.text).not.toContain('private');
    // The key doesn't open the rest either.
    const whole = await serve(
      new Request(`${SERVER}/v1/sync`, {
        method: 'POST',
        headers: {
          origin: ORIGIN,
          'content-type': 'application/json',
          authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({ v: 1, cursor: 0, push: [] }),
      }),
    );
    expect(whole.status).toBe(401);
  });

  it('counts the days where the user is', async () => {
    // Half past midnight in Tunis, still the day before in UTC.
    const late = { at: '2026-12-22T23:30:00.000Z' };
    const tunis = await setup(late);
    expect((await tunis.ask('list_applications')).json.today).toBe(
      '2026-12-23',
    );
    const utc = await setup({ ...late, timeZone: 'UTC' });
    expect((await utc.ask('list_applications')).json.today).toBe('2026-12-22');
  });

  it('logs the tool and how it went, never what it said', async () => {
    const { ask, lines } = await setup();
    lines.length = 0;
    await ask('add_application', { company: 'Secret Company' });
    await ask('get_application', { id: 'Secret id' });
    const calls = lines.map((l) => JSON.parse(l)).filter((l) => l.tool);
    expect(calls).toMatchObject([
      {
        route: 'POST /mcp',
        status: 200,
        tool: 'add_application',
        outcome: 'ok',
      },
      { tool: 'get_application', outcome: 'refused' },
    ]);
    expect(lines.join()).not.toContain('Secret');
  });
});

describe('the door of the connector', () => {
  const list = {
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/list',
    params: {},
  };
  const ask = (
    serve: (request: Request) => Promise<Response>,
    headers: Record<string, string>,
    path = '/mcp',
  ) =>
    serve(
      new Request(SERVER + path, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
          'mcp-protocol-version': '2025-11-25',
          ...headers,
        },
        body: JSON.stringify(list),
      }),
    );

  it('opens only with a key, and offers no other way in', async () => {
    const { serve, key, connect } = await setup();
    const open = await ask(serve, { authorization: `Bearer ${key}` });
    expect(open.status).toBe(200);
    expect(open.headers.get('cache-control')).toBe('no-store');

    for (const headers of [
      {},
      { authorization: key },
      { authorization: 'Bearer c1.wrong' },
    ] as Record<string, string>[]) {
      const refused = await ask(serve, headers);
      expect(refused.status).toBe(401);
      expect(refused.headers.get('www-authenticate')).toBe('Bearer');
    }
    await expect(connect('c1.wrong')).rejects.toThrow();

    for (const path of [
      '/.well-known/oauth-protected-resource/mcp',
      '/.well-known/oauth-protected-resource',
      '/.well-known/oauth-authorization-server',
    ]) {
      const found = await serve(new Request(SERVER + path));
      expect(found.status).toBe(404);
    }
  });

  it('answers Claude’s servers and pages, and no other page', async () => {
    const { serve, key } = await setup();
    const from = async (origin: string) =>
      (await ask(serve, { authorization: `Bearer ${key}`, origin })).status;
    expect(await from('https://claude.ai')).toBe(200);
    expect(await from('https://claude.ai.evil.example')).toBe(403);
    expect(await from('https://notclaude.ai')).toBe(403);
    // Not even the app's own page: it has no use for it.
    expect(await from(ORIGIN)).toBe(403);
    // And an assistant gets no further than this address.
    expect((await ask(serve, {}, '/v1/spaces')).status).toBe(403);
  });
});
