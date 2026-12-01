export function getRemainingSecondsFromDeadline(
  expiresAt: number,
  now = Date.now(),
) {
  return Math.max(Math.ceil((expiresAt - now) / 1000), 0);
}

export function getServerNowMs(clockOffsetMs: number, clientNowMs = Date.now()) {
  return clientNowMs + clockOffsetMs;
}
