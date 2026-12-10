import type { OpsEnvironment } from './environment.model';

/**
 * The demo build: no server. The `local` and `production` builds swap this
 * file for one that names a Supabase project.
 */
export const environment: OpsEnvironment = {
  supabase: null,
  focus: 'build',
};
