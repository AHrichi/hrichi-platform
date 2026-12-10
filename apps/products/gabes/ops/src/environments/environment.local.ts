import type { OpsEnvironment } from './environment.model';

/**
 * The stack `supabase start` runs on this machine (see the schema README).
 * Its key is the CLI's fixed local-development publishable key.
 */
export const environment: OpsEnvironment = {
  supabase: {
    url: 'http://127.0.0.1:54331',
    anonKey: 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH',
  },
  focus: 'build',
};
