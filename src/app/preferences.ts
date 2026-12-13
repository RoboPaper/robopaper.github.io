import { useCallback, useEffect, useState } from 'react';

const updated = 'robopaper:preference';

/** Old preference names are read once and copied to their semantic key. */
const legacyPreferenceKeys: Record<string, string> = {
  'app-sidebar-width': 'v1-sidebar-width',
};

function storedPreference(key: string): string | null {
  try {
    const current = localStorage.getItem('rp:' + key);
    if (current !== null) return current;
    const legacy = legacyPreferenceKeys[key];
    if (!legacy) return null;
    const previous = localStorage.getItem('rp:' + legacy);
    if (previous === null) return null;
    localStorage.setItem('rp:' + key, previous);
    return previous;
  } catch { return null; }
}

export function readPref<T>(key: string, fallback: T): T {
  try {
    const value = storedPreference(key);
    return value === null ? fallback : JSON.parse(value) as T ?? fallback;
  } catch { return fallback; }
}

export function usePref<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => readPref(key, fallback));
  useEffect(() => {
    const receive = (event: Event) => {
      const detail = (event as CustomEvent<{key:string;value:T}>).detail;
      if (detail.key === key) setValue(detail.value);
    };
    window.addEventListener(updated, receive);
    return () => window.removeEventListener(updated, receive);
  }, [key]);
  const update = useCallback((value: T) => {
    setValue(value);
    try { localStorage.setItem('rp:' + key, JSON.stringify(value)); } catch { /* Optional preference. */ }
    window.dispatchEvent(new CustomEvent(updated, {detail:{key,value}}));
  }, [key]);
  return [value, update] as const;
}
