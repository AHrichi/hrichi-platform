import type { BoardServerMessage } from '@ah/products/lasertag/domain';
import {
  BoardRoom,
  ROOM_MAX,
  type RoomSocket,
  type RoomState,
} from './board-room';

class FakeSocket implements RoomSocket {
  readonly sent: BoardServerMessage[] = [];
  closed: number | null = null;
  private attachment: unknown = null;
  send(message: string) {
    this.sent.push(JSON.parse(message) as BoardServerMessage);
  }
  close(code?: number) {
    this.closed = code ?? 1000;
  }
  serializeAttachment(value: unknown) {
    this.attachment = structuredClone(value);
  }
  deserializeAttachment() {
    return this.attachment;
  }
  last() {
    return this.sent.at(-1);
  }
}

function room() {
  const sockets: FakeSocket[] = [];
  const stored = new Map<string, unknown>();
  const state: RoomState = {
    acceptWebSocket: (ws) => void sockets.push(ws as FakeSocket),
    getWebSockets: () => sockets,
    storage: {
      get: async <T>(key: string) => stored.get(key) as T | undefined,
      put: async <T>(key: string, value: T) => void stored.set(key, value),
    },
  };
  return { board: new BoardRoom(state), sockets, stored, state };
}

const marker = (id: string) =>
  JSON.stringify({
    type: 'op',
    op: { op: 'add', item: { id, kind: 'marker', tone: 'ally', x: 10, y: 20 } },
  });

describe('the live tactic board', () => {
  it('sends the board on join and every op to everyone', async () => {
    const { board } = room();
    const a = new FakeSocket();
    const b = new FakeSocket();
    await board.join(a, 'player-a');
    expect(a.last()).toEqual({
      type: 'state',
      state: { version: 0, items: [] },
      present: 1,
    });
    await board.join(b, 'player-b');
    expect(a.last()).toEqual({ type: 'present', present: 2 });

    await board.webSocketMessage(a, marker('mark1'));
    for (const s of [a, b]) {
      expect(s.last()).toMatchObject({
        type: 'op',
        version: 1,
        by: 'player-a',
      });
    }
  });

  it('keeps the board in storage for the next person to join', async () => {
    const { board, stored, state } = room();
    const a = new FakeSocket();
    await board.join(a, 'player-a');
    await board.webSocketMessage(a, marker('mark1'));
    expect(stored.get('board')).toMatchObject({ version: 1 });

    const later = new BoardRoom(state);
    const c = new FakeSocket();
    await later.join(c, 'player-c');
    expect(c.last()).toMatchObject({ type: 'state', state: { version: 1 } });
  });

  it('refuses bad ops, duplicates and floods, to the sender only', async () => {
    const { board } = room();
    const a = new FakeSocket();
    const b = new FakeSocket();
    await board.join(a, 'player-a');
    await board.join(b, 'player-b');
    const before = b.sent.length;
    await board.webSocketMessage(a, '{"type":"op","op":{"op":"add"}}');
    expect(a.last()).toEqual({ type: 'refused', problem: 'invalid' });
    await board.webSocketMessage(a, 'not json');
    expect(a.last()).toEqual({ type: 'refused', problem: 'invalid' });
    await board.webSocketMessage(a, marker('mark1'));
    await board.webSocketMessage(a, marker('mark1'));
    expect(a.last()).toEqual({ type: 'refused', problem: 'duplicate' });
    expect(b.sent.length).toBe(before + 1);
    for (let i = 0; i < 12; i++)
      await board.webSocketMessage(a, marker(`flood${i}`));
    expect(a.last()).toEqual({ type: 'refused', problem: 'busy' });
  });

  it('turns people away past the room limit, and counts who left', async () => {
    const { board, sockets } = room();
    for (let i = 0; i < ROOM_MAX; i++)
      await board.join(new FakeSocket(), `p${i}`);
    const extra = new FakeSocket();
    await board.join(extra, 'late');
    expect(extra.last()).toEqual({ type: 'refused', problem: 'busy' });
    expect(extra.closed).toBe(1013);
    sockets.pop();
    const first = sockets[0] as FakeSocket;
    await board.webSocketClose(sockets[1]);
    expect(first.last()).toEqual({ type: 'present', present: ROOM_MAX - 1 });
  });
});
