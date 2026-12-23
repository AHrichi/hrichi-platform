import { createHash } from 'node:crypto';
import {
  type FormChallenge,
  type FormProof,
  FormProver,
  readChallenge,
  sendWithProof,
  solveChallenge,
} from './form-proof';

/** A puzzle as the database makes one (ADR-0048), with its answer. */
function puzzle(answer: number, max = 2000, runsOutIn = 1200): FormChallenge {
  const salt = `${'ab'.repeat(12)}.${Math.floor(Date.now() / 1000) + runsOutIn}`;
  return {
    salt,
    challenge: createHash('sha256').update(`${salt}${answer}`).digest('hex'),
    max,
    signature: 'c'.repeat(64),
  };
}

describe('the forms’ puzzle (ADR-0048)', () => {
  it('reads the server’s puzzle, and nothing else', () => {
    const p = puzzle(7);
    expect(readChallenge(p)).toEqual(p);
    expect(readChallenge(null)).toBeNull();
    expect(readChallenge({ ...p, max: 0 })).toBeNull();
    expect(readChallenge({ ...p, salt: 'abc' })).toBeNull();
    expect(readChallenge({ ...p, challenge: 'XYZ' })).toBeNull();
  });

  it('finds the answer by trying the numbers in turn', async () => {
    expect(await solveChallenge(puzzle(1234))).toMatchObject({ number: 1234 });
    expect(await solveChallenge(puzzle(0))).toMatchObject({ number: 0 });
    expect(await solveChallenge(puzzle(1999))).toMatchObject({ number: 1999 });
    // A puzzle changed on the way has no answer below max.
    expect(await solveChallenge(puzzle(2500))).toBeNull();
  });

  it('starts when the form shows and hands each answer over once', async () => {
    const answers = [11, 22, 33];
    let fetched = 0;
    const prover = new FormProver(async () => puzzle(answers[fetched++] ?? 0));
    prover.warm();
    prover.warm();
    expect(fetched).toBe(1);
    expect(await prover.take()).toMatchObject({ number: 11 });
    // Used: the next send gets a new puzzle.
    expect(await prover.take()).toMatchObject({ number: 22 });
    expect(fetched).toBe(2);
  });

  it('replaces a puzzle about to run out', async () => {
    const made = [puzzle(5, 2000, 30), puzzle(6)];
    const prover = new FormProver(async () => made.shift());
    expect(await prover.take()).toMatchObject({ number: 6 });
  });

  it('gives no answer when the server hands out no puzzle', async () => {
    const prover = new FormProver(async () => {
      throw new Error('HTTP 404');
    });
    expect(await prover.take()).toBeNull();
    expect(await new FormProver(async () => ({ nope: 1 })).take()).toBeNull();
  });
});

describe('sending a form with its answer', () => {
  const why = (e: unknown) =>
    e === 'check-failed' ? 'refused' : e === 'HTTP 404' ? 'no-proof' : 'other';
  const prover = (...answers: number[]) =>
    new FormProver(async () => puzzle(answers.shift() ?? 0));

  it('sends the answer with the form', async () => {
    const sent: (FormProof | null)[] = [];
    const r = await sendWithProof(
      prover(3),
      async (p) => {
        sent.push(p);
        return 'ok';
      },
      why,
    );
    expect(r).toBe('ok');
    expect(sent.map((p) => p?.number)).toEqual([3]);
  });

  it('tries once more with a new puzzle when the answer is refused', async () => {
    const sent: (number | undefined)[] = [];
    const r = await sendWithProof(
      prover(3, 4),
      async (p) => {
        sent.push(p?.number);
        if (sent.length === 1) throw 'check-failed';
        return 'ok';
      },
      why,
    );
    expect(r).toBe('ok');
    expect(sent).toEqual([3, 4]);
  });

  it('sends without an answer to a database not migrated yet', async () => {
    const sent: (number | undefined)[] = [];
    await sendWithProof(
      prover(3),
      async (p) => {
        sent.push(p?.number);
        if (p) throw 'HTTP 404';
        return 'ok';
      },
      why,
    );
    expect(sent).toEqual([3, undefined]);
    // No puzzle handed out: straight away without one.
    const none = new FormProver(async () => {
      throw new Error('HTTP 404');
    });
    const plain: (FormProof | null)[] = [];
    await sendWithProof(
      none,
      async (p) => {
        plain.push(p);
        return 'ok';
      },
      why,
    );
    expect(plain).toEqual([null]);
  });

  it('passes on any other refusal, and a second refused answer', async () => {
    await expect(
      sendWithProof(
        prover(3),
        async () => {
          throw 'full';
        },
        why,
      ),
    ).rejects.toBe('full');
    await expect(
      sendWithProof(
        prover(3, 4),
        async () => {
          throw 'check-failed';
        },
        why,
      ),
    ).rejects.toBe('check-failed');
  });
});
