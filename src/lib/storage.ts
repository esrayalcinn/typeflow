import { PracticeMode } from "../data/wordlists";

export interface KeyStat {
  hits: number;
  misses: number;
  /** Exponential moving average of latency in milliseconds */
  emaMs: number;
}

export interface SessionRecord {
  id: string;
  timestamp: number;
  mode: PracticeMode;
  wpm: number;
  accuracy: number;
  wordCount: number;
  adaptive: boolean;
  topWeakKeys: string[];
}

export interface ModeProfile {
  keys: Record<string, KeyStat>;
  bigrams: Record<string, KeyStat>;
  /** Keyed by `${expected}=>${typed}` */
  confusions: Record<string, number>;
  sessions: SessionRecord[];
}

export interface CoachStore {
  version: 1;
  profiles: Record<PracticeMode, ModeProfile>;
}

const STORAGE_KEY = "keycraft-store-v1";

export function createEmptyProfile(): ModeProfile {
  return {
    keys: {},
    bigrams: {},
    confusions: {},
    sessions: [],
  };
}

export function createEmptyStore(): CoachStore {
  return {
    version: 1,
    profiles: {
      english: createEmptyProfile(),
      turkish: createEmptyProfile(),
      code: createEmptyProfile(),
    },
  };
}

export function loadStore(): CoachStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyStore();
    const parsed = JSON.parse(raw) as Partial<CoachStore>;
    const base = createEmptyStore();
    if (parsed.profiles) {
      for (const mode of ["english", "turkish", "code"] as PracticeMode[]) {
        if (parsed.profiles[mode]) {
          base.profiles[mode] = {
            keys: parsed.profiles[mode].keys ?? {},
            bigrams: parsed.profiles[mode].bigrams ?? {},
            confusions: parsed.profiles[mode].confusions ?? {},
            sessions: parsed.profiles[mode].sessions ?? [],
          };
        }
      }
    }
    return base;
  } catch {
    return createEmptyStore();
  }
}

export function saveStore(store: CoachStore): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota failures
  }
}

export function exportStoreJson(store: CoachStore): string {
  return JSON.stringify(store, null, 2);
}

export function parseStoreJson(raw: string): CoachStore | null {
  try {
    const parsed = JSON.parse(raw) as Partial<CoachStore>;
    if (!parsed || typeof parsed !== "object" || !parsed.profiles) return null;
    const base = createEmptyStore();
    for (const mode of ["english", "turkish", "code"] as PracticeMode[]) {
      if (parsed.profiles[mode]) {
        base.profiles[mode] = {
          keys: parsed.profiles[mode].keys ?? {},
          bigrams: parsed.profiles[mode].bigrams ?? {},
          confusions: parsed.profiles[mode].confusions ?? {},
          sessions: parsed.profiles[mode].sessions ?? [],
        };
      }
    }
    return base;
  } catch {
    return null;
  }
}
