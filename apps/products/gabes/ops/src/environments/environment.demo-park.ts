import type { OpsEnvironment } from './environment.model';

/**
 * The demo park in park focus: every park screen, no server. Only for
 * recording the app tour's videos (tools/scripts/gabes-tour-videos.mjs);
 * it is never deployed.
 */
export const environment: OpsEnvironment = {
  supabase: null,
  focus: 'park',
};
