import {
  applyOp,
  type BoardOp,
  type BoardServerMessage,
  type BoardState,
  EMPTY_BOARD,
} from '@ah/products/lasertag/domain';

interface Room {
  state: BoardState;
  readonly sockets: Set<RoomSocket>;
}

/**
 * Tactic board rooms in this page, behind the browser's `WebSocket` shape:
 * ops are applied in order and sent to everyone in the meeting, as the
 * Durable Object does. The ticket came from the real service; the room
 * trusts the URL, which is enough for a demo and for the screen tests.
 */
export class LiveRooms {
  private readonly rooms = new Map<string, Room>();

  /** Puts something on a meeting's board before anyone opens it. */
  prepare(meetingId: string, ops: readonly BoardOp[]): void {
    const room = this.room(meetingId);
    for (const op of ops) {
      const next = applyOp(room.state, op);
      if (typeof next !== 'string') room.state = next;
    }
  }

  /** What is on a meeting's board now. */
  board(meetingId: string): BoardState {
    return this.room(meetingId).state;
  }

  open(url: string): WebSocket {
    const meeting =
      /\/v1\/meetings\/([0-9a-f-]{36})\/live/.exec(url)?.[1] ?? '';
    // The app uses the few members RoomSocket has; the rest aren't there.
    return new RoomSocket(this.room(meeting)) as unknown as WebSocket;
  }

  private room(meetingId: string): Room {
    const found = this.rooms.get(meetingId);
    if (found) return found;
    const made: Room = { state: EMPTY_BOARD, sockets: new Set() };
    this.rooms.set(meetingId, made);
    return made;
  }
}

class RoomSocket extends EventTarget {
  readyState = 0;

  constructor(private readonly room: Room) {
    super();
    setTimeout(() => {
      if (this.readyState !== 0) return;
      this.readyState = 1;
      room.sockets.add(this);
      const present = room.sockets.size;
      this.receive({ type: 'state', state: room.state, present });
      for (const s of room.sockets) {
        if (s !== this) s.receive({ type: 'present', present });
      }
    });
  }

  send(text: string): void {
    const { op } = JSON.parse(text) as { op: BoardOp };
    const next = applyOp(this.room.state, op);
    if (typeof next === 'string') {
      this.receive({ type: 'refused', problem: next });
      return;
    }
    this.room.state = next;
    for (const s of this.room.sockets) {
      s.receive({ type: 'op', op, version: next.version, by: 'demo' });
    }
  }

  close(): void {
    this.readyState = 3;
    this.room.sockets.delete(this);
    this.dispatchEvent(new Event('close'));
  }

  private receive(message: BoardServerMessage): void {
    this.dispatchEvent(
      new MessageEvent('message', { data: JSON.stringify(message) }),
    );
  }
}
