import type { OpsEnvironment } from './environment.model';

/**
 * The venue's hosted Supabase project `gabes-adventure` (Paris,
 * `eu-west-3`). The publishable key is public by design: row-level
 * security decides what each signed-in person can read and write. Never put
 * the secret key here.
 */
export const environment: OpsEnvironment = {
  supabase: {
    url: 'https://jhnvdtigogfztcxkbldj.supabase.co',
    anonKey: 'sb_publishable_P5heyWyZbHixMYGi6NExsA_nNUX0SPL',
  },
  focus: 'build',
};
