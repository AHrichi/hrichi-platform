import {
  fromBase64Url,
  generateVapidKeys,
  toBase64Url,
} from '@ah/shared/push-sender';
import { pushSender } from './worker';

const NOW = new Date('2027-05-01T10:00:00Z');
const MESSAGE = {
  title: 'First evening',
  body: 'Saturday 8 May at 19:00 · The football field',
  url: '/events/1',
  tag: 'event-1',
  urgent: false,
};

/** A phone's side of Web Push: real keys, so the encryption really runs. */
async function phone() {
  const pair = (await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits'],
  )) as CryptoKeyPair;
  const raw = await crypto.subtle.exportKey('raw', pair.publicKey);
  return {
    endpoint: 'https://web.push.apple.com/abc',
    playerId: 'nour',
    p256dh: toBase64Url(new Uint8Array(raw as ArrayBuffer)),
    auth: toBase64Url(crypto.getRandomValues(new Uint8Array(16))),
    at: NOW.toISOString(),
  };
}

async function sender(answer: () => Response | Promise<Response>) {
  const keys = await generateVapidKeys();
  const asked: { url: string; init: RequestInit }[] = [];
  const push = pushSender(
    {
      VAPID_PUBLIC_KEY: keys.publicKey,
      VAPID_PRIVATE_KEY: keys.privateKey,
      RP_ID: 'barq.example',
    },
    () => NOW,
    async (input, init) => {
      asked.push({ url: String(input), init: init ?? {} });
      return answer();
    },
  );
  if (!push) throw new Error('No sender');
  return { push, keys, asked };
}

describe('the phone sender', () => {
  it('is off without both keys', () => {
    expect(pushSender({ RP_ID: 'barq.example' })).toBeNull();
    expect(
      pushSender({ RP_ID: 'barq.example', VAPID_PUBLIC_KEY: 'B' }),
    ).toBeNull();
  });

  it('signs as the app and encrypts the words', async () => {
    const { push, keys, asked } = await sender(
      () => new Response(null, { status: 201 }),
    );
    expect(push.publicKey).toBe(keys.publicKey);
    expect(await push.send(await phone(), MESSAGE, 3600)).toBe('sent');
    const [{ url, init }] = asked;
    expect(url).toBe('https://web.push.apple.com/abc');
    const headers = new Headers(init.headers);
    expect(headers.get('ttl')).toBe('3600');
    const token = /t=([^,]+)/.exec(headers.get('authorization') ?? '')?.[1];
    const claims = JSON.parse(
      new TextDecoder().decode(fromBase64Url(token?.split('.')[1] ?? '')),
    );
    expect(claims).toMatchObject({
      aud: 'https://web.push.apple.com',
      sub: 'https://barq.example',
    });
    expect(new TextDecoder().decode(init.body as Uint8Array)).not.toContain(
      'football',
    );
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('wakes a sleeping phone only for news that can’t wait', async () => {
    const { push, asked } = await sender(() => new Response());
    const target = await phone();
    await push.send(target, MESSAGE, 60);
    await push.send(target, { ...MESSAGE, urgent: true }, 60);
    const urgency = asked.map(({ init }) =>
      new Headers(init.headers).get('urgency'),
    );
    expect(urgency).toEqual(['normal', 'high']);
  });

  it('tells a phone that is gone from one that didn’t answer', async () => {
    const target = await phone();
    const status = async (code: number) => {
      const { push } = await sender(() => new Response(null, { status: code }));
      return push.send(target, MESSAGE, 60);
    };
    expect(await status(410)).toBe('gone');
    expect(await status(404)).toBe('gone');
    expect(await status(500)).toBe('failed');
    const { push } = await sender(() => {
      throw new TypeError('network');
    });
    expect(await push.send(target, MESSAGE, 60)).toBe('failed');
    const { push: other } = await sender(() => new Response());
    expect(await other.send({ ...target, p256dh: 'AAAA' }, MESSAGE, 60)).toBe(
      'failed',
    );
  });
});
