import * as v from 'valibot';
import {
  applyOp,
  BoardClientMessageSchema,
  type BoardServerMessage,
  type BoardState,
  EMPTY_BOARD,
} from '@ah/products/lasertag/domain';

/** The Workers runtime's socket pair; this app has no Workers types. */
declare const WebSocketPair: new () => Record<0 | 1, unknown>;

/** The parts of a WebSocket the room uses. */
export interface RoomSocket {
  send(message: string): void;
  close(code?: number, reason?: string): void;
  serializeAttachment(value: unknown): void;
  deserializeAttachment(): unknown;
}

/** The parts of a Durable Object's state the room uses. */
export interface RoomState {
  acceptWebSocket(ws: RoomSocket, tags?: string[]): void;
  getWebSockets(): RoomSocket[];
  readonly storage: {
    get<T>(key: string): Promise<T | undefined>;
    put<T>(key: string, value: T): Promise<void>;
  };
}

interface Attachment {
  readonly player: string;
  /** When this socket's recent ops arrived, for the burst limit. */
  readonly recent: readonly number[];
}

/** Forty people is a big clan meeting; more is someone's script. */
export const ROOM_MAX = 40;
const MESSAGE_BYTES = 2048;
/** Ten ops a second each: dragging sends a stream, a flood is refused. */
const BURST = { count: 10, ms: 1000 };

/**
 * One meeting's live tactic board (ADR-0033): a Durable Object with
 * hibernating WebSockets, so an idle meeting costs nothing. The Worker
 * checks the ticket and passes the player's id; the room trusts only that.
 * The board is kept in the object's storage, so it survives a restart and
 * is there when the meeting opens again.
 */
export class BoardRoom {
  private board: BoardState | null = null;

  constructor(private readonly state: RoomState) {}

  /** The Worker's upgrade request, already checked. */
  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('upgrade') !== 'websocket') {
      return new Response('Expected a WebSocket', { status: 426 });
    }
    const player = request.headers.get('x-barq-player') ?? '';
    const pair = new WebSocketPair();
    await this.join(pair[1] as RoomSocket, player);
    // 101 with the client end: Workers' own Response, not the standard one.
    return new Response(null, {
      status: 101,
      webSocket: pair[0],
    } as ResponseInit);
  }

  async join(ws: RoomSocket, player: string): Promise<void> {
    if (this.state.getWebSockets().length >= ROOM_MAX) {
      this.state.acceptWebSocket(ws);
      send(ws, { type: 'refused', problem: 'busy' });
      ws.close(1013, 'Room full');
      return;
    }
    this.state.acceptWebSocket(ws, [player]);
    ws.serializeAttachment({ player, recent: [] } satisfies Attachment);
    const present = this.state.getWebSockets().length;
    send(ws, { type: 'state', state: await this.load(), present });
    this.broadcast({ type: 'present', present }, ws);
  }

  async webSocketMessage(
    ws: RoomSocket,
    raw: string | ArrayBuffer,
  ): Promise<void> {
    const text = typeof raw === 'string' ? raw : new TextDecoder().decode(raw);
    const attachment = ws.deserializeAttachment() as Attachment | null;
    if (!attachment) return;
    const now = Date.now();
    const recent = attachment.recent.filter((t) => now - t < BURST.ms);
    if (recent.length >= BURST.count) {
      send(ws, { type: 'refused', problem: 'busy' });
      return;
    }
    ws.serializeAttachment({ ...attachment, recent: [...recent, now] });
    let message: unknown;
    try {
      message = text.length <= MESSAGE_BYTES ? JSON.parse(text) : null;
    } catch {
      message = null;
    }
    const parsed = v.safeParse(BoardClientMessageSchema, message);
    if (!parsed.success) {
      send(ws, { type: 'refused', problem: 'invalid' });
      return;
    }
    const next = applyOp(await this.load(), parsed.output.op);
    if (typeof next === 'string') {
      send(ws, { type: 'refused', problem: next });
      return;
    }
    this.board = next;
    await this.state.storage.put('board', next);
    this.broadcast({
      type: 'op',
      op: parsed.output.op,
      version: next.version,
      by: attachment.player,
    });
  }

  async webSocketClose(ws: RoomSocket): Promise<void> {
    const present = this.state.getWebSockets().filter((s) => s !== ws).length;
    this.broadcast({ type: 'present', present }, ws);
  }

  async webSocketError(ws: RoomSocket): Promise<void> {
    await this.webSocketClose(ws);
  }

  private async load(): Promise<BoardState> {
    this.board ??=
      (await this.state.storage.get<BoardState>('board')) ?? EMPTY_BOARD;
    return this.board;
  }

  private broadcast(message: BoardServerMessage, except?: RoomSocket): void {
    for (const socket of this.state.getWebSockets()) {
      if (socket !== except) send(socket, message);
    }
  }
}

function send(ws: RoomSocket, message: BoardServerMessage): void {
  try {
    ws.send(JSON.stringify(message));
  } catch {
    // The socket closed meanwhile; its close handler tidies up.
  }
}
