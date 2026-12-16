import { messageFor } from '../functions/push-send/messages';
import {
  b64urlDecode,
  b64urlEncode,
  encrypt,
  isPushEndpoint,
  ngswPayload,
  vapidAuthorization,
} from '../functions/push-send/webpush';

// RFC 8291, Appendix A: the standard's own example (public test data).
const RFC = {
  plaintext: 'V2hlbiBJIGdyb3cgdXAsIEkgd2FudCB0byBiZSBhIHdhdGVybWVsb24',
  asPrivate: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  asPublic:
    'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  uaPrivate: 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94',
  uaPublic:
    'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  authSecret: 'BTBZMqHH6r4Tts7J_aSIgg',
  cek: 'oIhVW04MRdy2XN9CiKLxTg',
  nonce: '4h_95klXJ5E_qnoN',
};

/** The phone's side of RFC 8291, to read back what was sent. */
async function decrypt(
  body: Uint8Array,
  uaPublic: Uint8Array,
  uaPrivate: Uint8Array,
  authSecret: Uint8Array,
): Promise<string> {
  const salt = body.slice(0, 16);
  const idLength = body[20] as number;
  const asPublic = body.slice(21, 21 + idLength);
  const ciphertext = body.slice(21 + idLength);
  const jwk = {
    kty: 'EC',
    crv: 'P-256',
    x: b64urlEncode(uaPublic.slice(1, 33)),
    y: b64urlEncode(uaPublic.slice(33, 65)),
    d: b64urlEncode(uaPrivate),
  };
  const priv = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveBits'],
  );
  const pub = await crypto.subtle.importKey(
    'raw',
    asPublic,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );
  const secret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: pub }, priv, 256),
  );
  const mac = async (key: Uint8Array, data: Uint8Array) =>
    new Uint8Array(
      await crypto.subtle.sign(
        'HMAC',
        await crypto.subtle.importKey(
          'raw',
          key,
          { name: 'HMAC', hash: 'SHA-256' },
          false,
          ['sign'],
        ),
        data,
      ),
    );
  const te = new TextEncoder();
  const join = (...p: Uint8Array[]) => {
    const out = new Uint8Array(p.reduce((n, x) => n + x.length, 0));
    let i = 0;
    for (const x of p) {
      out.set(x, i);
      i += x.length;
    }
    return out;
  };
  const prkKey = await mac(authSecret, secret);
  const ikm = await mac(
    prkKey,
    join(te.encode('WebPush: info\0'), uaPublic, asPublic, new Uint8Array([1])),
  );
  const prk = await mac(salt, ikm);
  const cek = (
    await mac(
      prk,
      join(te.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])),
    )
  ).slice(0, 16);
  const nonce = (
    await mac(
      prk,
      join(te.encode('Content-Encoding: nonce\0'), new Uint8Array([1])),
    )
  ).slice(0, 12);
  const plain = new Uint8Array(
    await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: nonce },
      await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']),
      ciphertext,
    ),
  );
  // Drop the padding delimiter (0x02) at the end.
  return new TextDecoder().decode(plain.slice(0, plain.lastIndexOf(2)));
}

describe('Web Push encryption (RFC 8291)', () => {
  it('derives the standard’s own key and nonce from its example', async () => {
    const out = await encrypt(
      b64urlDecode(RFC.plaintext),
      b64urlDecode(RFC.uaPublic),
      b64urlDecode(RFC.authSecret),
      {
        senderKeys: {
          publicRaw: b64urlDecode(RFC.asPublic),
          d: b64urlDecode(RFC.asPrivate),
        },
        salt: b64urlDecode(RFC.salt),
      },
    );
    expect(b64urlEncode(out.cek)).toBe(RFC.cek);
    expect(b64urlEncode(out.nonce)).toBe(RFC.nonce);
    // Header: salt, record size 4096, the sender's 65-byte key.
    expect(b64urlEncode(out.body.slice(0, 16))).toBe(RFC.salt);
    expect(new DataView(out.body.buffer).getUint32(16)).toBe(4096);
    expect(out.body[20]).toBe(65);
    expect(b64urlEncode(out.body.slice(21, 86))).toBe(RFC.asPublic);
    // 41 bytes of text, the delimiter and the 16-byte tag.
    expect(out.body.length).toBe(86 + 41 + 1 + 16);
  });

  it('is read back by the phone, with a fresh key and salt each time', async () => {
    const text = 'Zipline is closed';
    const a = await encrypt(
      new TextEncoder().encode(text),
      b64urlDecode(RFC.uaPublic),
      b64urlDecode(RFC.authSecret),
    );
    const b = await encrypt(
      new TextEncoder().encode(text),
      b64urlDecode(RFC.uaPublic),
      b64urlDecode(RFC.authSecret),
    );
    expect(b64urlEncode(a.body)).not.toBe(b64urlEncode(b.body));
    await expect(
      decrypt(
        a.body,
        b64urlDecode(RFC.uaPublic),
        b64urlDecode(RFC.uaPrivate),
        b64urlDecode(RFC.authSecret),
      ),
    ).resolves.toBe(text);
  });
});

describe('VAPID (RFC 8292)', () => {
  it('signs a JWT for the push service’s origin that its key verifies', async () => {
    const pair = (await crypto.subtle.generateKey(
      { name: 'ECDSA', namedCurve: 'P-256' },
      true,
      ['sign', 'verify'],
    )) as CryptoKeyPair;
    const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
    const publicRaw = new Uint8Array(
      await crypto.subtle.exportKey('raw', pair.publicKey),
    );
    const now = new Date('2026-12-01T10:00:00Z');
    const header = await vapidAuthorization(
      'https://fcm.googleapis.com/fcm/send/abc123',
      { publicKey: b64urlEncode(publicRaw), privateKey: jwk.d as string },
      'https://github.com/example/app',
      now,
    );
    const m = /^vapid t=([^,]+), k=(.+)$/.exec(header);
    expect(m?.[2]).toBe(b64urlEncode(publicRaw));
    const [h, p, sig] = (m?.[1] ?? '').split('.');
    const claims = JSON.parse(
      new TextDecoder().decode(b64urlDecode(p as string)),
    );
    expect(claims).toEqual({
      aud: 'https://fcm.googleapis.com',
      exp: now.getTime() / 1000 + 12 * 3600,
      sub: 'https://github.com/example/app',
    });
    const ok = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      pair.publicKey,
      b64urlDecode(sig as string),
      new TextEncoder().encode(`${h}.${p}`),
    );
    expect(ok).toBe(true);
  });
});

describe('where and what is sent', () => {
  it('posts only to the browsers’ push services', () => {
    expect(isPushEndpoint('https://fcm.googleapis.com/fcm/send/x')).toBe(true);
    expect(
      isPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/x'),
    ).toBe(true);
    expect(isPushEndpoint('https://web.push.apple.com/QG-x')).toBe(true);
    expect(isPushEndpoint('https://db5p.notify.windows.com/w/?token=x')).toBe(
      true,
    );
    expect(isPushEndpoint('http://fcm.googleapis.com/fcm/send/x')).toBe(false);
    expect(isPushEndpoint('https://evil.example/fcm.googleapis.com')).toBe(
      false,
    );
    expect(isPushEndpoint('https://169.254.169.254/latest')).toBe(false);
    expect(
      isPushEndpoint(
        'http://host.docker.internal:4399/push/1',
        'http://host.docker.internal:4399/',
      ),
    ).toBe(true);
  });

  it('says what happened without naming anyone, in the phone’s language', () => {
    expect(
      messageFor(
        { kind: 'check-failed', data: { checkKind: 'opening' } },
        'en',
        'Zipline',
      ),
    ).toEqual({
      title: 'Zipline is closed',
      body: 'It failed the opening check. It stays closed until someone allowed clears it.',
      url: '/',
    });
    expect(
      messageFor(
        { kind: 'incident-filed', data: { incidentKind: 'injury' } },
        'ar',
        null,
      ),
    ).toMatchObject({ title: 'بلاغ جديد: إصابة', url: '/incidents' });
    expect(
      messageFor(
        { kind: 'inspections-due', data: { overdue: 2, soon: 1 } },
        'fr',
        null,
      ).body,
    ).toBe('2 en retard ou jamais faites, 1 dues sous 7 jours.');
    const payload = JSON.parse(ngswPayload('T', 'B', '/incidents'));
    expect(payload.notification.data.onActionClick.default).toEqual({
      operation: 'navigateLastFocusedOrOpen',
      url: '/incidents',
    });
  });
});
