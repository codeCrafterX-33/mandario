export function getRemainingSecondsFromDeadline(
  expiresAt: number,
  now = Date.now(),
) {
  return Math.max(Math.ceil((expiresAt - now) / 1000), 0);
}
