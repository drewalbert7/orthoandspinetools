/**
 * Public /api/analytics/stats response helpers.
 * Canonical shape is { success: true, data }. Older payloads also spread
 * every stats key at the top level; readers still accept that form.
 */

export function wrapPublicStatsPayload<T>(data: T): { success: true; data: T } {
  return { success: true, data };
}

export function unwrapPublicStatsPayload<T = unknown>(body: unknown): T {
  if (body && typeof body === 'object' && 'data' in body) {
    const nested = (body as { data?: unknown }).data;
    if (nested && typeof nested === 'object') return nested as T;
  }
  return body as T;
}

export function publicStatsPayloadKeys(body: Record<string, unknown>): string[] {
  return Object.keys(body).sort();
}

export function isDedupedPublicStatsPayload(body: Record<string, unknown>): boolean {
  if (body.success !== true) return false;
  if (!body.data || typeof body.data !== 'object') return false;
  if ('pageViews' in body || 'bots' in body || 'series' in body) return false;
  return true;
}
