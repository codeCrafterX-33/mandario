// Limit the fallback to renderer initialization. A decorative canvas must never
// replace the landing page when an OS preference or unavailable GPU rules it out.
export function optionalParticleRenderer<T>(reducedMotion: boolean, create: () => T): T | null {
  if (reducedMotion) return null;
  try { return create(); } catch { return null; }
}
