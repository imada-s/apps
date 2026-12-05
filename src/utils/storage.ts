const ENDINGS_STORAGE_KEY = 'kisaragi_endings';

export function readUnlockedEndings(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(ENDINGS_STORAGE_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function saveUnlockedEndings(endings: string[]): void {
  try {
    localStorage.setItem(ENDINGS_STORAGE_KEY, JSON.stringify(endings));
  } catch {
    // Storage can be unavailable in private browsing; gameplay still works in memory.
  }
}
