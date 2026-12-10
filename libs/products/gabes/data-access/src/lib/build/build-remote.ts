import type { BuildEvent } from '@ah/products/gabes/domain';

/** Events the server got after a point, and the point to ask from next. */
export interface BuildPull {
  readonly events: readonly BuildEvent[];
  /** The latest `received_at` seen; null when nothing came. */
  readonly latest: string | null;
  /** A full page came back: ask again from `latest`. */
  readonly more: boolean;
}

/** The server side of the build log (ADR-0037). */
export interface BuildRemote {
  /** Stored once, however often it's sent. */
  send(event: BuildEvent): Promise<void>;
  /** Events the server received at or after `since` (all, when null). */
  pull(since: string | null): Promise<BuildPull>;
  /** Stored once by id; a second upload is a no-op. */
  uploadPhoto(id: string, bytes: ArrayBuffer): Promise<void>;
}

/**
 * The demo: no server. Events stay on this phone, which is all the owner
 * needs before the hosted project is set up.
 */
export class DemoBuildRemote implements BuildRemote {
  async send(): Promise<void> {
    // Kept on the phone only.
  }

  async pull(): Promise<BuildPull> {
    return { events: [], latest: null, more: false };
  }

  async uploadPhoto(): Promise<void> {
    // Kept on the phone only.
  }
}
