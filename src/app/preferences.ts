import { useCallback, useEffect, useState } from 'react';

const updated = 'robopaper:preference';

export function readPref<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem('rp:' + key) ?? 'null') as T ?? fallback; }
  catch { return fallback; }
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
