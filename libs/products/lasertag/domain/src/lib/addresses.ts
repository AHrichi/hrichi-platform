/** BARQ is two apps, each at its own address (ADR-0072). */
export type AppSide = 'players' | 'team';

/**
 * Where the two apps live. Passkeys belong to the players' address, which
 * names the team's in `/.well-known/webauthn`; the edge knows both.
 */
export const BARQ_ORIGINS: Readonly<Record<AppSide, string>> = {
  players: 'https://product-lasertag.ahmed-hrichi.workers.dev',
  team: 'https://product-lasertag-team.ahmed-hrichi.workers.dev',
};

/** The same two on a developer's computer. */
export const LOCAL_ORIGINS: Readonly<Record<AppSide, string>> = {
  players: 'http://localhost:4315',
  team: 'http://localhost:4321',
};

/**
 * A page of one of the apps, for a reader who is at `host` now. Whatever
 * `path` holds, it stays a path: it can't lead to another site.
 */
export function addressIn(side: AppSide, path: string, host: string): string {
  const origins = host === 'localhost' ? LOCAL_ORIGINS : BARQ_ORIGINS;
  return `${origins[side]}/${path.replace(/^[/\\]+/, '')}`;
}
