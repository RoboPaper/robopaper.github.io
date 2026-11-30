import { useState } from 'react';

export function readPref<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem('rp:' + key) ?? 'null') as T ?? fallback; }
  catch { return fallback; }
}

export function usePref<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => readPref(key, fallback));
  function update(value: T) {
    setValue(value);
    try { localStorage.setItem('rp:' + key, JSON.stringify(value)); } catch { /* Optional preference. */ }
  }
  return [value, update] as const;
}
