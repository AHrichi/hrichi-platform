import { fromBase64Url, hmac, hmacVerify, isId, toBase64Url } from '../crypto';

/**
 * A pass into a meeting's live tactic board: `t1.<meetingId>.<playerId>.
 * <expiry>.<sig>`. The API issues it to a clan member; the live room
 * checks it with the same secret, so the room never reads the database.
 * Two minutes is enough to open the socket.
 */
export const TICKET_VERSION = 't1';
export const TICKET_SECONDS = 120;

export interface TicketClaims {
  readonly meetingId: string;
  readonly playerId: string;
  readonly expiresAt: Date;
}

export async function signTicket(
  secret: string,
  claims: TicketClaims,
): Promise<string> {
  if (!isId(claims.meetingId) || !isId(claims.playerId)) {
    throw new Error('Ticket ids must be UUIDs');
  }
  const expiry = Math.floor(claims.expiresAt.getTime() / 1000);
  const payload = `${TICKET_VERSION}.${claims.meetingId}.${claims.playerId}.${expiry}`;
  return `${payload}.${toBase64Url(await hmac(secret, payload))}`;
}

export async function verifyTicket(
  secret: string,
  ticket: string,
  meetingId: string,
  now: Date,
): Promise<TicketClaims | null> {
  const parts = ticket.split('.');
  if (parts.length !== 5 || parts[0] !== TICKET_VERSION) return null;
  const [version, meeting, playerId, expiryText, signatureText] = parts;
  if (meeting !== meetingId || !isId(meeting) || !isId(playerId)) return null;
  if (!/^\d{1,12}$/.test(expiryText)) return null;
  const signature = fromBase64Url(signatureText);
  if (!signature) return null;
  const ok = await hmacVerify(
    secret,
    `${version}.${meeting}.${playerId}.${expiryText}`,
    signature,
  );
  if (!ok) return null;
  const expiresAt = new Date(Number(expiryText) * 1000);
  return expiresAt > now ? { meetingId, playerId, expiresAt } : null;
}
