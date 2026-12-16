// Web Push, written on WebCrypto alone so it runs the same in Deno (the
// Edge Function) and Node (its tests), with no library to trust:
// - RFC 8291: the message is encrypted for the phone (aes128gcm);
// - RFC 8292: VAPID, the server signs who it is (ES256 JWT).
// Free: the browsers' own push services (Google, Mozilla, Apple,
// Microsoft) carry it, with no account.

const te = new TextEncoder();

export function b64urlEncode(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function b64urlDecode(text: string): Uint8Array {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const raw = atob(b64 + pad);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) {
    out.set(p, i);
    i += p.length;
  }
  return out;
}

async function hmac(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey(
    'raw',
    key,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}

/** A P-256 key as JWK, from its raw public point and private scalar. */
function p256Jwk(publicRaw: Uint8Array, d?: Uint8Array): JsonWebKey {
  return {
    kty: 'EC',
    crv: 'P-256',
    x: b64urlEncode(publicRaw.slice(1, 33)),
    y: b64urlEncode(publicRaw.slice(33, 65)),
    ...(d ? { d: b64urlEncode(d) } : {}),
    ext: true,
  };
}

export interface EncryptOptions {
  /** For tests only: a fixed sender key (raw public, private scalar). */
  readonly senderKeys?: {
    readonly publicRaw: Uint8Array;
    readonly d: Uint8Array;
  };
  /** For tests only: a fixed salt. */
  readonly salt?: Uint8Array;
}

export interface Encrypted {
  readonly body: Uint8Array;
  /** Exposed for the RFC's test vector. */
  readonly cek: Uint8Array;
  readonly nonce: Uint8Array;
}

/**
 * RFC 8291: encrypts `plaintext` for a phone's subscription (its p256dh
 * public key and auth secret), as one aes128gcm record of 4096.
 */
export async function encrypt(
  plaintext: Uint8Array,
  uaPublic: Uint8Array,
  authSecret: Uint8Array,
  options: EncryptOptions = {},
): Promise<Encrypted> {
  if (plaintext.length > 3993) throw new Error('payload too long');
  let senderPrivate: CryptoKey;
  let asPublic: Uint8Array;
  if (options.senderKeys) {
    asPublic = options.senderKeys.publicRaw;
    senderPrivate = await crypto.subtle.importKey(
      'jwk',
      p256Jwk(asPublic, options.senderKeys.d),
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      ['deriveBits'],
    );
  } else {
    const pair = (await crypto.subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveBits'],
    )) as CryptoKeyPair;
    senderPrivate = pair.privateKey;
    asPublic = new Uint8Array(
      await crypto.subtle.exportKey('raw', pair.publicKey),
    );
  }
  const salt = options.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const uaKey = await crypto.subtle.importKey(
    'raw',
    uaPublic,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: uaKey },
      senderPrivate,
      256,
    ),
  );
  const one = new Uint8Array([1]);
  const prkKey = await hmac(authSecret, ecdhSecret);
  const keyInfo = concat(
    te.encode('WebPush: info'),
    new Uint8Array([0]),
    uaPublic,
    asPublic,
  );
  const ikm = await hmac(prkKey, concat(keyInfo, one));
  const prk = await hmac(salt, ikm);
  const cek = (
    await hmac(
      prk,
      concat(
        te.encode('Content-Encoding: aes128gcm'),
        new Uint8Array([0]),
        one,
      ),
    )
  ).slice(0, 16);
  const nonce = (
    await hmac(
      prk,
      concat(te.encode('Content-Encoding: nonce'), new Uint8Array([0]), one),
    )
  ).slice(0, 12);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, [
    'encrypt',
  ]);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: nonce },
      aes,
      concat(plaintext, new Uint8Array([2])),
    ),
  );
  const header = new Uint8Array(16 + 4 + 1 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096);
  header[20] = asPublic.length;
  header.set(asPublic, 21);
  return { body: concat(header, ciphertext), cek, nonce };
}

/**
 * RFC 8292: the `Authorization` header for one push service: a JWT for
 * its origin, valid 12 hours (24 at most), signed with the VAPID key.
 */
export async function vapidAuthorization(
  endpoint: string,
  keys: { readonly publicKey: string; readonly privateKey: string },
  subject: string,
  now: Date = new Date(),
): Promise<string> {
  const publicRaw = b64urlDecode(keys.publicKey);
  const key = await crypto.subtle.importKey(
    'jwk',
    p256Jwk(publicRaw, b64urlDecode(keys.privateKey)),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const part = (o: unknown) => b64urlEncode(te.encode(JSON.stringify(o)));
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({
    aud: new URL(endpoint).origin,
    exp: Math.floor(now.getTime() / 1000) + 12 * 60 * 60,
    sub: subject,
  })}`;
  // WebCrypto signs ECDSA as r || s, which is what JWS wants.
  const signature = new Uint8Array(
    await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      key,
      te.encode(unsigned),
    ),
  );
  return `vapid t=${unsigned}.${b64urlEncode(signature)}, k=${keys.publicKey}`;
}

/**
 * The browsers' push services. A subscription anywhere else is refused,
 * so the function can't be made to post to an arbitrary address.
 */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /^web\.push\.apple\.com$/,
  /^[a-z0-9-]+\.notify\.windows\.com$/,
];

export function isPushEndpoint(endpoint: string, testPrefix = ''): boolean {
  if (testPrefix !== '' && endpoint.startsWith(testPrefix)) return true;
  try {
    const url = new URL(endpoint);
    return (
      url.protocol === 'https:' && PUSH_HOSTS.some((h) => h.test(url.hostname))
    );
  } catch {
    return false;
  }
}

/** What Angular's service worker shows, and where a tap takes you. */
export function ngswPayload(title: string, body: string, url: string): string {
  return JSON.stringify({
    notification: {
      title,
      body,
      icon: '/icons/icon-192x192.png',
      data: {
        onActionClick: {
          default: { operation: 'navigateLastFocusedOrOpen', url },
        },
      },
    },
  });
}
