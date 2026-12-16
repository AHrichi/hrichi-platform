import type { OpsEnvironment } from './environment.model';

/**
 * The stack `supabase start` runs on this machine (see the schema README).
 * Its key is the CLI's fixed local-development publishable key.
 */
export const environment: OpsEnvironment = {
  supabase: {
    url: 'http://127.0.0.1:54331',
    anonKey: 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH',
    // This machine's local push key (push-setup.mjs --local); public.
    vapidPublicKey:
      'BChF7EHX3AUPwN9oEilOQ7d5RehsGbomVQVgmJDoTwnQWIvLKqe_xPBuvpT6-ueeKqFiR0SIq8XdLFVHBk8ejYE',
  },
};
