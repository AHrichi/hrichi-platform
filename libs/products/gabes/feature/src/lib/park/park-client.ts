import { inject, Injectable, InjectionToken } from '@angular/core';
import type { SupabaseClient } from '@supabase/supabase-js';

/** The Supabase project a build talks to. */
export interface GabesSupabaseConfig {
  readonly url: string;
  /** The project's publishable key; row-level security does the guarding. */
  readonly anonKey: string;
}

/** Null (the default): the demo park, no server, no sign-in. */
export const GABES_SUPABASE = new InjectionToken<GabesSupabaseConfig | null>(
  'GABES_SUPABASE',
  { providedIn: 'root', factory: () => null },
);

/**
 * One Supabase client for the app, loaded only when a project is set, so
 * the demo never downloads supabase-js. The session lives in localStorage:
 * someone signed in once stays signed in offline, and the token refreshes
 * itself whenever there is a network.
 */
@Injectable({ providedIn: 'root' })
export class ParkClient {
  private readonly config = inject(GABES_SUPABASE);
  private client: Promise<SupabaseClient> | null = null;

  readonly enabled = this.config !== null;

  get(): Promise<SupabaseClient> {
    const config = this.config;
    if (!config) throw new Error('No Supabase project is configured');
    this.client ??= import('@supabase/supabase-js').then(({ createClient }) =>
      createClient(config.url, config.anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
          storageKey: 'gabes-ops-auth',
        },
      }),
    );
    return this.client;
  }

  /**
   * A client that keeps nothing: to check a password without touching the
   * app's own sign-in. Sign it out after, which ends its session.
   */
  async probe(): Promise<SupabaseClient> {
    const config = this.config;
    if (!config) throw new Error('No Supabase project is configured');
    const { createClient } = await import('@supabase/supabase-js');
    return createClient(config.url, config.anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: 'gabes-ops-probe',
      },
    });
  }
}
