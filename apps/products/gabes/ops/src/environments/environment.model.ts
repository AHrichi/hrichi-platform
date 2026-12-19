import type {
  GabesFocus,
  GabesSupabaseConfig,
} from '@ah/products/gabes/feature';

/** What a build of the team app talks to. Builds swap `environment.ts`. */
export interface OpsEnvironment {
  /** Null: the demo park, no server and no sign-in. */
  supabase: GabesSupabaseConfig | null;
  /** `build`: the app in its areas (ADR-0039). `park` brings back the park's screens (the recording demo). */
  focus: GabesFocus;
}
