import { Injectable, inject, OnDestroy, signal } from '@angular/core';
import {
  applyOp,
  type BoardOp,
  type BoardServerMessage,
  type BoardState,
  EMPTY_BOARD,
} from '@ah/products/lasertag/domain';
import { BarqSession, problemOf } from './barq-session';

/** `WebSocket.OPEN`. */
const OPEN = 1;

export type LiveStatus = 'connecting' | 'live' | 'offline';

/**
 * A meeting's live tactic board: a ticket from the API, then a WebSocket
 * to the meeting's room. The room is the authority: an op shows once the
 * room sends it back, so everyone sees the same board in the same order.
 */
@Injectable()
export class BoardLive implements OnDestroy {
  private readonly session = inject(BarqSession);
  private socket: WebSocket | null = null;
  private closing = false;

  readonly status = signal<LiveStatus>('connecting');
  readonly board = signal<BoardState>(EMPTY_BOARD);
  readonly present = signal(0);
  /** The last refusal or failure, as a problem for the screen to word. */
  readonly refused = signal<string | null>(null);

  async open(meetingId: string): Promise<void> {
    this.close();
    this.closing = false;
    this.status.set('connecting');
    try {
      const api = await this.session.api();
      const ticket = await api.boardTicket(meetingId);
      const url = api.liveUrl(ticket);
      if (!url) throw new Error('No service');
      const socket = this.session.socket(url);
      this.socket = socket;
      socket.addEventListener('message', (event) => this.receive(event.data));
      socket.addEventListener('close', () => {
        if (this.socket === socket && !this.closing) this.status.set('offline');
      });
      socket.addEventListener('error', () => {
        if (this.socket === socket) this.status.set('offline');
      });
    } catch (error) {
      this.refused.set(problemOf(error).code);
      this.status.set('offline');
    }
  }

  send(op: BoardOp): void {
    if (this.socket?.readyState !== OPEN) {
      this.status.set('offline');
      return;
    }
    this.refused.set(null);
    this.socket.send(JSON.stringify({ type: 'op', op }));
  }

  close(): void {
    this.closing = true;
    this.socket?.close();
    this.socket = null;
  }

  ngOnDestroy(): void {
    this.close();
  }

  private receive(data: unknown): void {
    let message: BoardServerMessage;
    try {
      message = JSON.parse(String(data)) as BoardServerMessage;
    } catch {
      return;
    }
    switch (message.type) {
      case 'state':
        this.board.set(message.state);
        this.present.set(message.present);
        this.status.set('live');
        return;
      case 'present':
        this.present.set(message.present);
        return;
      case 'op': {
        const next = applyOp(this.board(), message.op);
        if (typeof next !== 'string') this.board.set(next);
        return;
      }
      case 'refused':
        this.refused.set(message.problem);
        return;
    }
  }
}
