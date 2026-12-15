/**
 * Lightweight in-memory stale-while-revalidate cache keyed by active auth token.
 * Keeps Dashboard and History instant on route switches while still refreshing
 * fresh data from the API in the background.
 */

interface CacheEntry<T> {
  data: T;
  updatedAt: number;
}

const store = new Map<string, CacheEntry<unknown>>();

function getScopePrefix(): string | null {
  if (typeof localStorage === "undefined") return null;
  const token = localStorage.getItem("mockmate_token");
  return token ? token.slice(-16) : null;
}

export function getCachedData<T>(key: string): T | null {
  const scope = getScopePrefix();
  if (!scope) return null;
  const entry = store.get(`${scope}:${key}`);
  return entry ? (entry.data as T) : null;
}

export function setCachedData<T>(key: string, data: T): void {
  const scope = getScopePrefix();
  if (!scope) return;
  store.set(`${scope}:${key}`, { data, updatedAt: Date.now() });
}

export function clearCachedData(): void {
  store.clear();
}
