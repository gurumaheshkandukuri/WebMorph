import type { PlaybookId } from '../types/webmorph';

const AFFINITY_STORAGE_KEY = 'webmorph_m2_affinity_weights_v1';
const INTENT_CACHE_STORAGE_KEY = 'webmorph_m2_intent_cache_v1';

export interface CachedIntentEntry {
  normalized_intent: string;
  playbook_id: Exclude<PlaybookId, 'AMBIGUOUS'>;
  confidence: number;
  cached_at: string;
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return null;
}

export function clampAffinity(val: number): number {
  return Number(Math.max(0.2, Math.min(0.8, val)).toFixed(3));
}

export function loadAffinityWeights(): Record<string, number> {
  const storage = getSafeStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(AFFINITY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        clean[k] = clampAffinity(v);
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveAffinityWeights(weights: Record<string, number>): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    const clean: Record<string, number> = {};
    for (const [k, v] of Object.entries(weights)) {
      clean[k] = clampAffinity(v);
    }
    storage.setItem(AFFINITY_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore quota errors
  }
}

export function clearAffinityWeights(): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.removeItem(AFFINITY_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function loadIntentCache(): Record<string, CachedIntentEntry> {
  const storage = getSafeStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(INTENT_CACHE_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, CachedIntentEntry>;
  } catch {
    return {};
  }
}

export function saveIntentCacheEntry(entry: CachedIntentEntry): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    const cache = loadIntentCache();
    cache[entry.normalized_intent] = entry;
    // Keep most recent 25 entries
    const keys = Object.keys(cache);
    if (keys.length > 25) {
      delete cache[keys[0]];
    }
    storage.setItem(INTENT_CACHE_STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore quota errors
  }
}
