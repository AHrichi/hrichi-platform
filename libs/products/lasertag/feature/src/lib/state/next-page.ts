/**
 * Where to go once someone has a badge: back to the team page that asked for
 * one, or to the badge. Only the team's own pages count, so a made-up link
 * can't send anyone elsewhere.
 */
export function nextPage(wanted: string | null): string {
  return wanted && /^\/staff(\/[a-z-]+)*$/.test(wanted) ? wanted : '/badge';
}
