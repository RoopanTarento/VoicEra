/** Where someone lands right after signing up or signing in: their sandbox
 * page (limits, then the tour, then their first agent) the first time, and
 * Agents every time after that. */
export function landingAfterAuth(isFirstLogin?: boolean): string {
  return isFirstLogin ? "/sandbox?welcome=1" : "/dashboard";
}
