export const selectionKey = "mestier:fabrication:selection";
export const draftKey = "mestier:fabrication:contact";
export const selectionChange = "mestier:selection";
export const briefChange = "mestier:brief";

// The in-memory copy keeps the page usable when storage is disabled.
const memory = new Map<string, unknown>();
export function stored<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(key);
    if (raw !== null) return (JSON.parse(raw) as T) ?? fallback;
  } catch { /* storage off */ }
  return (memory.get(key) as T | undefined) ?? fallback;
}
export function save(key: string, value: unknown) {
  memory.set(key, value);
  try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* storage off */ }
}
/** Forget only the draft entries actually erased from this tab’s storage. */
export function forgetBriefEntries(keys: string[]) {
  if (!keys.includes(draftKey) && !keys.includes(selectionKey)) return;
  for (const key of keys) memory.delete(key);
  window.dispatchEvent(new Event(briefChange));
  if (keys.includes(selectionKey)) window.dispatchEvent(new Event(selectionChange));
}
