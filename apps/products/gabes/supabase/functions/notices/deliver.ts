/**
 * Sends what the database handed out: one encrypted message per device,
 * a few at a time. Pure but for `send`, so the tests can stand in for the
 * phones' push services.
 */
import { type Lang, noticePayload, noticeText } from './messages.ts';
import type { NoticeTopic } from './messages.ts';
import type { PushResult, PushTarget } from './web-push.ts';

export interface ClaimedNotice {
  readonly id: number;
  readonly topic: NoticeTopic;
  readonly facts: Readonly<Record<string, unknown>>;
  readonly devices: readonly {
    readonly id: string;
    readonly endpoint: string;
    readonly p256dh: string;
    readonly auth: string;
    readonly lang: Lang;
  }[];
}

export interface Delivery {
  /** Notices to forget: every device answered, for good or ill. */
  readonly done: number[];
  /** Devices that took at least one. */
  readonly reached: string[];
  /** Devices whose push service says they no longer exist. */
  readonly gone: string[];
}

export type Send = (
  target: PushTarget,
  payload: string,
  topic: NoticeTopic,
) => Promise<PushResult>;

const AT_ONCE = 8;

export async function deliver(
  notices: readonly ClaimedNotice[],
  send: Send,
): Promise<Delivery> {
  const reached = new Set<string>();
  const gone = new Set<string>();
  /** Notices a push service was too busy for: the next nudge tries again. */
  const again = new Set<number>();
  const jobs = notices.flatMap((n) => n.devices.map((d) => ({ n, d })));
  const work = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { n, d } = job;
      if (gone.has(d.id)) continue;
      try {
        const result = await send(
          { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
          noticePayload(
            noticeText(n.topic, n.facts, d.lang),
            `${n.topic}-${n.id}`,
            d.lang,
            n.topic,
          ),
          n.topic,
        );
        if (result.ok) reached.add(d.id);
        else if (result.gone) gone.add(d.id);
        else if (result.status === 429 || result.status >= 500) again.add(n.id);
      } catch {
        // The push service couldn't be reached.
        again.add(n.id);
      }
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  return {
    done: notices.map((n) => n.id).filter((id) => !again.has(id)),
    reached: [...reached],
    gone: [...gone],
  };
}
